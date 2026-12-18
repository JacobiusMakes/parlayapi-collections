"""Black-box checks for the optional process split using fictional records only."""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest


TOOL = Path(__file__).resolve().parents[1] / "tools" / "odds_call_audit.py"
PLAIN = "at_utc,scope,request,credits"
SPLIT = PLAIN + ",process"
TIME = "2026-01-03T19:00:00"
CALL = TIME + "Z,private-marker,game,3"
ROWS = [CALL + ",3", CALL + ",10", CALL + ",3", CALL + ",10", CALL + ",99"]


class ProcessSplitTests(unittest.TestCase):
    def cli(self, *flags, rows=None, header=SPLIT, reject=False):
        with tempfile.TemporaryDirectory() as root:
            args = [sys.executable, "-IB", str(TOOL), *flags]
            if rows is not None:
                path = Path(root) / "private-marker.csv"
                path.write_text("\n".join([header, *rows, ""]), encoding="utf-8")
                args.append(str(path))
            run = subprocess.run(args, capture_output=True, text=True, timeout=10)
        self.assertNotIn("private-marker", run.stdout + run.stderr)
        self.assertEqual(run.returncode, 2 if reject else 0, run.stderr)
        if reject:
            self.assertEqual(run.stdout, "")
            self.assertTrue(run.stderr)
        else:
            self.assertEqual(run.stderr, "")
        return run.stdout

    def test_demo_preserves_aggregate(self):
        old = json.loads(self.cli("--demo", "--json"))
        self.assertEqual(json.loads(self.cli("--demo", "--by-process", "--json")), old)
        self.assertIn("Across processes |", self.cli("--demo", "--by-process"))

    def test_headers_are_opt_in_and_exact(self):
        self.cli(rows=ROWS, reject=True)
        self.cli("--by-process", rows=[CALL], header=PLAIN, reject=True)
        for header in (PLAIN + ",Process", SPLIT + ",extra", SPLIT.replace("credits,process", "process,credits")):
            self.cli("--by-process", rows=ROWS, header=header, reject=True)
        self.cli("--by-process", rows=[CALL], reject=True)

    def test_invalid_slot_rejects_entire_file_privately(self):
        for slot in ("", "0", "01", "100", "+1", " 2", "２", "private-marker-token"):
            with self.subTest(slot=slot):
                self.cli("--by-process", rows=ROWS + [CALL + "," + slot], reject=True)
        self.cli("--by-process", "--json", rows=ROWS + [CALL + ",private-marker"], reject=True)

    def test_nonconsecutive_repeat_order_and_conservation(self):
        out = self.cli("--by-process", rows=ROWS)
        lines = [s for s in out.splitlines() if s.startswith("Process ") and "|" in s]
        self.assertEqual(lines, [
            "Process 3 | calls 2 | credits 6 | internal repeats 1 | repeat credits 3",
            "Process 10 | calls 2 | credits 6 | internal repeats 1 | repeat credits 3",
            "Process 99 | calls 1 | credits 3 | internal repeats 0 | repeat credits 0",
        ])
        self.assertIn("Across processes | calls 2 | credits 6", out.splitlines())
        totals = json.loads(self.cli("--by-process", "--json", rows=ROWS))
        self.assertEqual(totals["duplicate_calls"], 1 + 1 + 2)
        self.assertEqual(totals["duplicate_credits"], 3 + 3 + 6)
        self.assertEqual(totals["shared_credits"] + totals["duplicate_credits"], 15)

    def test_json_matches_four_columns_and_exposes_no_slots(self):
        rows = [CALL + ",1", CALL + ",99", CALL.replace(",game,3", ",other,1") + ",1"]
        plain = [line.rsplit(",", 1)[0] for line in rows]
        totals = json.loads(self.cli("--by-process", "--json", rows=rows))
        self.assertEqual(totals, json.loads(self.cli("--json", rows=plain, header=PLAIN)))
        self.assertEqual(totals, dict(calls=3, credits=7, duplicate_calls=1,
                                      duplicate_credits=3, shared_calls=2, shared_credits=4))

    def test_scope_request_and_nanosecond_precision(self):
        rows = [CALL + ",1", CALL.replace("Z", ".000000001Z") + ",2",
                CALL.replace("game", "Game") + ",2", CALL.replace("private-marker", "other") + ",2",
                CALL.replace("Z", ".000Z") + ",2"]
        totals = json.loads(self.cli("--by-process", "--json", rows=rows))
        self.assertEqual((totals["shared_calls"], totals["duplicate_credits"]), (4, 3))
        self.assertIn("Across processes | calls 1 | credits 3", self.cli("--by-process", rows=rows))

    def test_sort_by_credits_before_slot_or_call_count(self):
        rows = [CALL + ",1", CALL + ",1", CALL.replace(",game,3", ",other,7") + ",99"]
        out = self.cli("--by-process", rows=rows)
        self.assertLess(out.index("Process 99 |"), out.index("Process 1 |"))
        self.assertIn("Across processes | calls 0 | credits 0", out.splitlines())

    def test_conflicting_cost_across_processes_is_invalid(self):
        self.cli("--by-process", rows=[CALL + ",1", CALL[:-1] + "4,2"], reject=True)


if __name__ == "__main__":
    unittest.main()
