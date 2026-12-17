import importlib.util
import subprocess
import sys
from pathlib import Path
import unittest

path = Path(__file__).resolve().parents[1] / "docs/nfl-odds-api/check_props.py"
spec = importlib.util.spec_from_file_location("check_props", path)
app = importlib.util.module_from_spec(spec)
spec.loader.exec_module(app)


class TestNFL(unittest.TestCase):
    def test_demo(self):
        result = app.summarize(app.example())["by_book"]
        self.assertEqual(result["fanduel"]["priced"], 2)
        self.assertEqual(result["fanduel"]["missing_id"], 1)
        self.assertEqual(result["draftkings"]["matching_id"], 1)
        self.assertEqual(result["fanduel"]["matching_id"], 1)
        self.assertEqual(result["draftkings"]["priced"], 1)

    def test_no_credit_for_mismatched_or_surplus_id(self):
        for row in app.example():
            for link in [row["over_link"] + "1", row["over_link"].replace("https", "http"),
                         row["over_link"] + "&x", row["over_link"].replace(".com", ".com.invalid")]:
                result = app.summarize([dict(row, over_link=link)])
                self.assertEqual(result["by_book"][row["bookmaker"]]["check_format"], 1)
        self.assertEqual(app.classify("draftkings", "MOCK#1",
                         app.example()[0]["over_link"].replace("%23", "#")), "check_format")

    def test_missing_and_repeated(self):
        q = dict(app.example()[0], over_link=None)
        stats = app.summarize([q, q])["by_book"]["draftkings"]
        self.assertEqual(stats["missing_link"], 2)
        self.assertEqual(stats["priced"], 2)
        self.assertEqual(app.summarize([])["rows_on_page"], 0)

    def test_reject_unusable_responses(self):
        row = app.example()[0]
        for rows in [{"error": 429}, [None], [{}], [dict(row, over_price=True)],
                     [dict(row, over_price=1.91)], [dict(row, over_price=float("nan"))],
                     [dict(row, sport_key="baseball_mlb")], [dict(row, bookmaker="other")],
                     [dict(row, books=[])]]:
            with self.subTest(rows=rows), self.assertRaises(ValueError):
                app.summarize(rows)

    def test_no_leak(self):
        p = subprocess.run([sys.executable, "-B", path, "--demo"], capture_output=True, check=True)
        self.assertNotIn(b"MOCK", p.stdout)
        self.assertNotIn(b"https", p.stdout)
        self.assertEqual(p.stderr, b"")
