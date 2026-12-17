"""Exercise the offline audit against synthetic exports only."""
from contextlib import redirect_stdout, redirect_stderr
import csv
import importlib.util
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch


target = Path(__file__).parents[1] / "tools/odds_call_audit.py"
spec = importlib.util.spec_from_file_location("odds_call_audit", target)
tool = importlib.util.module_from_spec(spec)
spec.loader.exec_module(tool)
HEADER = "at_utc,scope,request,credits\n"
T = "2024-02-29T19:30:00"
ROW = T + "Z,a,b,3\n"


class AuditTests(unittest.TestCase):
    def invoke(self, *args):
        out, err = io.StringIO(), io.StringIO()
        with redirect_stdout(out), redirect_stderr(err), patch("socket.socket") as connect:
            try:
                status = tool.main(list(args))
            except SystemExit as exc:
                status = exc.code
            connect.assert_not_called()
        return status, out.getvalue(), err.getvalue()

    def test_demo(self):
        status, out, err = self.invoke("--demo", "--json")
        self.assertEqual((status, err), (0, ""))
        self.assertEqual(json.loads(out), dict(calls=6, credits=16, duplicate_calls=2,
                         duplicate_credits=6, shared_calls=4, shared_credits=10))
        self.assertIn("to review", self.invoke("--demo")[1])

    def test_aliases_case_and_fractional_instants(self):
        data = (HEADER + ROW + T + ".000000001Z,a,b,3\n" + T + ".1Z,a,b,3\n" +
                T + "Z,A,b,3\n" + T + "Z,a,B,3\n" + T + ".10Z,a,b,3\n" +
                T + ".000Z,a,b,3\n")
        result = tool.audit(io.StringIO(data))
        self.assertEqual(result["shared_calls"], 5)
        self.assertEqual(result["duplicate_credits"], 6)

    def test_bad_schema_or_missing_data(self):
        for data in ["", HEADER, HEADER + "\n", HEADER.upper() + ROW,
                     HEADER.replace("request", "request,url") + ROW, HEADER + ROW + "\n",
                     HEADER + ROW + ROW.replace(",3", ",4"), HEADER + ROW + '",a,b,3\n',
                     HEADER + ROW.strip() + ",extra", HEADER + ROW[:-3]]:
            with self.subTest(data=data), self.assertRaises((ValueError, csv.Error)):
                tool.audit(io.StringIO(data))

    def test_bad_clock(self):
        for ts in [T, T + "+00:00", T + ".1234567890Z", T + ".Z", T + "z",
                   "2023-02-29T19:30:00Z", "2026-01-01T24:00:00Z", "2026-12-31T23:59:60Z"]:
            with self.subTest(ts=ts), self.assertRaises(ValueError):
                tool.audit(io.StringIO(HEADER + ts + ",a,b,1\n"))

    def test_alias_and_cost_limits(self):
        for field in ["a,b,0", "a,b,01", "a,b,1.0", "a,b,+1", "a,b,-2", "a,b,１００",
                      "a,b,1000000000", " ,b,3", "a,,2", "a,b ,1", "a,π,1",
                      "a,https://example.invalid/odds,1", "A" * 65 + ",b,1"]:
            with self.subTest(field=field), self.assertRaises(ValueError):
                tool.audit(io.StringIO(HEADER + T + "Z," + field))
        row = T + ".123456789Z," + "a" * 64 + ",S_9-x,999999999"
        self.assertEqual(tool.audit(io.StringIO(HEADER + row))["credits"], 999999999)

    def test_row_cap(self):
        full = HEADER + ROW * 100000
        self.assertEqual(tool.audit(io.StringIO(full))["duplicate_calls"], 99999)
        with self.assertRaises(ValueError):
            tool.audit(io.StringIO(full + ROW))

    def test_private_csv_and_no_partial_output(self):
        with tempfile.TemporaryDirectory() as root:
            p = Path(root) / "private-marker.csv"
            p.write_bytes((HEADER + ROW.replace(",a,", ',"private-marker",')).replace("\n", "\r\n").encode())
            for options in [[], ["--json"]]:
                status, out, err = self.invoke(str(p), *options)
                self.assertEqual((status, err), (0, ""))
                self.assertNotIn("private-marker", out)
            for data in [b"\xff", (HEADER + ROW + T + "Z,a,https://private-marker,3").encode()]:
                p.write_bytes(data)
                status, out, err = self.invoke(str(p), "--json")
                self.assertEqual((status, out), (2, ""))
                self.assertNotIn("private-marker", err)

    def test_usage_errors_redact_arguments(self):
        for args in [[], ["--private-marker"], ["--demo", "private-marker"],
                     ["--demo=private-marker"], ["https://private-marker"], ["missing/private-marker"]]:
            status, out, err = self.invoke(*args)
            self.assertEqual((status, out), (2, ""))
            self.assertNotIn("private-marker", err)


if __name__ == "__main__":
    unittest.main()
