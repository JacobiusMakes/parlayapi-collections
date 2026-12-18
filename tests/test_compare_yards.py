"""Offline command-line checks using only fictional projections."""

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


SCRIPT = Path(__file__).resolve().parents[1] / "docs/compare-nfl-projections/compare_yards.py"
SAMPLE = b"A,62,66,60\nB,49,50,55\nC,84,80,87\nD,41,46,50\nE,75,,35"
EXPECTED = dict(rows=5, original_n=5, revised_n=4, paired_n=4,
                original_sum=6000, revised_sum=2200, paired_original_sum=2000,
                paired_revised_sum=2200, fallback_sum=6200, closer=2, farther=2, tied=0)


def invoke(data, *args):
    return subprocess.run([sys.executable, "-B", SCRIPT, *args],
                          input=data, capture_output=True, timeout=10)


class CompareYardsTests(unittest.TestCase):
    def accepted(self, data, *args):
        result = invoke(data, *args)
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual(result.stderr, b"")
        totals = json.loads(result.stdout)
        self.assertEqual(totals.keys(), EXPECTED.keys())
        self.assertTrue(all(type(value) is int for value in totals.values()))
        self.assertEqual(result.stdout.splitlines(), [json.dumps(totals, separators=(",", ":")).encode()])
        return totals

    def rejected(self, data, *args):
        result = invoke(data, *args)
        self.assertNotEqual(result.returncode, 0)
        self.assertEqual(result.stdout, b"")
        self.assertEqual(len(result.stderr.splitlines()), 1)
        self.assertNotIn(b"private", result.stderr.lower())
        return result.stderr

    def test_example_stdin_and_tsv_file(self):
        self.assertEqual(self.accepted(SAMPLE), EXPECTED)
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "projection sample.tsv"
            path.write_bytes(SAMPLE.replace(b",", b"\t").replace(b"\n", b"\r\n"))
            self.assertEqual(self.accepted(b"", path), EXPECTED)

    def test_all_missingness_patterns_and_true_zero(self):
        data = (b" \t\r A \t 3 \t 0 \t 1 \rB\t-2\t\t0\rC\t\t7\t2\r"
                b"D\t\t\t0\rE\t2\t4\t\rF\t1\t\t\rG\t\t3\t\rH\t\t\t")
        self.assertEqual(self.accepted(data), dict(
            rows=8, original_n=2, revised_n=2, paired_n=1,
            original_sum=400, revised_sum=600, paired_original_sum=200,
            paired_revised_sum=100, fallback_sum=300, closer=1, farther=0, tied=0))
        self.assertEqual(self.accepted(b"I,,,"), {k: int(k == "rows") for k in EXPECTED})

    def test_exact_hundredths_and_signed_values(self):
        totals = self.accepted(b" a-Z_1:. , -0.09 , +0.11 , 0.01 \nB,0.1,0.30,+0000.20")
        self.assertEqual(totals["tied"], 2)
        for field in ("original_sum", "revised_sum", "fallback_sum"):
            self.assertEqual(totals[field], 20)
        extremes = self.accepted(b"a" * 64 + b",-9999.99,+9999.99,+9999.99")
        self.assertEqual(extremes["original_sum"], 1999998)
        self.assertEqual(extremes["fallback_sum"], 0)

    def test_bad_numbers_even_when_final_is_missing(self):
        for cell in ("NaN", "1e2", "10000", "-.2", "8.", "8.001", "1 2", "+", "１", '"42"'):
            with self.subTest(cell=cell):
                self.rejected(f"private,{cell},,".encode())

    def test_bad_rows_and_no_partial_totals(self):
        for data in (b"", b" \r\n\t ", b"game_id,original,revised,final",
                     b"private,1,2", b"private,1,2,3,", b",1,2,3", b"private space,,,",
                     b'"private",,,', b"a" * 65 + b",,,", b"private\xff,,,",
                     b"private,1,2,3\nx\t1\t2\t3", b"private\t1\t2\t3\nx,1,2,3"):
            with self.subTest(data=data):
                self.rejected(data)
        error = self.rejected(b"private,1,2,3\r\n\r\n Private ,,,")
        self.assertIn(b"Line 3", error)

    def test_size_and_nonblank_row_boundaries(self):
        data = b"".join(f"{i},,,\n\n".encode() for i in range(1000))
        self.assertEqual(self.accepted(data)["rows"], 1000)
        self.rejected(data + b"private,,,")
        full = b"private,,,".ljust(128 * 1024)
        self.assertEqual(self.accepted(full)["rows"], 1)
        self.rejected(full + b" ")

    def test_file_and_argument_errors_hide_paths(self):
        with tempfile.TemporaryDirectory() as directory:
            missing = Path(directory) / "private.tsv"
            self.rejected(b"", missing)
            self.rejected(b"", missing, missing)


if __name__ == "__main__":
    unittest.main()
