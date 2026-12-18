"""Review matches locally without exposing the source log."""
from pathlib import Path
import json
import subprocess
import sys
import tempfile
import unittest

TOOL = Path(__file__).parents[1] / "tools/odds_call_audit.py"
CSV = TOOL.parents[1] / "docs/odds-request-audit/readers.csv"
HEADER = "at_utc,scope,request,credits"
ROW = "2026-06-01T18:00:00Z,private-scope,private-request,3"


class RepeatLines(unittest.TestCase):
    def run_tool(self, *flags, rows=None, split=False, invalid=False):
        with tempfile.TemporaryDirectory() as d:
            source = CSV
            if rows is not None:
                source = Path(d) / "private-file.csv"
                header = HEADER + (",process" if split else "")
                source.write_bytes(("\r\n".join([header] + rows) + "\r\n").encode())
            result = subprocess.run([sys.executable, "-IB", str(TOOL), str(source), *flags],
                                    capture_output=True, text=True, timeout=10)
        self.assertEqual(result.returncode, 2 if invalid else 0, result.stderr)
        self.assertNotIn("private-", result.stdout + result.stderr)
        self.assertNotIn("2026-", result.stdout + result.stderr)
        if invalid:
            self.assertEqual(result.stdout, "")
            self.assertTrue(result.stderr)
        else:
            self.assertEqual(result.stderr, "")
        return result.stdout

    @staticmethod
    def matches(text):
        return [line for line in text.splitlines() if line.startswith("Line ")]

    def test_example_points_to_the_right_pair_for_each_kind(self):
        self.assertEqual(self.matches(self.run_tool("--by-process", "--show-lines")), [
            "Line 3 matches line 2 | across processes",
            "Line 4 matches line 3 | same process",
        ])

    def test_first_matching_line_in_same_process_wins(self):
        rows = [ROW + "," + slot for slot in ("1", "2", "3", "2", "1", "2")]
        self.assertEqual(self.matches(self.run_tool("--show-lines", "--by-process", rows=rows, split=True)), [
            "Line 3 matches line 2 | across processes",
            "Line 4 matches line 2 | across processes",
            "Line 5 matches line 3 | same process",
            "Line 6 matches line 2 | same process",
            "Line 7 matches line 3 | same process",
        ])

    def test_short_file_with_unrelated_records(self):
        rows = [ROW, ROW.replace("Z", ".000000001Z"), ROW.replace("scope", "Scope"),
                ROW.replace("request", "Request"), ROW.replace("Z", ".000Z"), ROW]
        self.assertEqual(self.matches(self.run_tool("--show-lines", rows=rows)),
                         ["Line 6 matches line 2", "Line 7 matches line 2"])
        self.assertIn("Showing 0 of 0", self.run_tool("--show-lines", rows=rows[:4]))

    def test_implicit_output_does_not_change(self):
        self.assertNotIn("Line ", self.run_tool("--by-process"))
        plain = self.run_tool("--by-process", "--json")
        self.assertEqual(len(json.loads(plain)), 6)
        self.assertEqual(plain, self.run_tool("--json", "--show-lines", "--by-process"))

    def test_output_limit_and_full_validation(self):
        rows = [ROW] * 29
        out = self.run_tool("--show-lines", rows=rows)
        self.assertIn("Showing 20 of 28", out)
        self.assertEqual(len(self.matches(out)), 20)
        self.assertEqual(self.matches(out)[-1], "Line 22 matches line 2")
        for bad in ("private-malformed", ROW[:-1] + "4", ""):
            self.run_tool("--show-lines", rows=rows + [bad], invalid=True)
