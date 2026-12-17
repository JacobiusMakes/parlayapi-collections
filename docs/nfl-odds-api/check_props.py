"""Summarize a local, ungrouped NFL props response. No network or packages."""
import json
import re
import sys
from collections import Counter
from pathlib import Path
from urllib.parse import quote

BOOKS = ("draftkings", "fanduel")


def classify(book, sid, link):
    if sid is None or sid == "":
        return "missing_id"
    if link is None or link == "":
        return "missing_link"
    if not isinstance(link, str):
        return "check_format"
    if book == "fanduel":
        match = re.fullmatch(
            r"https://sportsbook\.fanduel\.com/addToBetslip\?marketId=[1-9][0-9]*\.[1-9][0-9]*&selectionId=([1-9][0-9]*)",
            link,
        )
        ok = type(sid) in (str, int) and match and match[1] == str(sid)
    else:
        match = re.fullmatch(
            r"https://sportsbook\.draftkings\.com/event/[1-9][0-9]{4,11}\?outcomes=(.+)",
            link,
        )
        ok = (isinstance(sid, str) and re.fullmatch(r"[A-Za-z0-9#_.:-]{3,120}", sid)
              and match and match[1] == quote(sid, safe=""))
    return "matching_id" if ok else "check_format"


def summarize(rows):
    """Each priced side goes in exactly one bucket. Repeated rows count again."""
    if not isinstance(rows, list):
        raise ValueError
    output = {b: Counter(rows=0, priced=0, matching_id=0, missing_id=0,
                         missing_link=0, check_format=0) for b in BOOKS}
    for row in rows:
        if (not isinstance(row, dict) or row.get("sport_key") != "americanfootball_nfl"
                or row.get("bookmaker") not in BOOKS or "books" in row
                or not any(side + "_price" in row for side in ("over", "under"))):
            raise ValueError
        book = row["bookmaker"]
        counts = output[book]
        counts["rows"] += 1
        for side in ("over", "under"):
            price = row.get(side + "_price")
            if price is None:
                continue
            if type(price) not in (int, float) or not 100 <= abs(price) < float("inf"):
                raise ValueError
            counts["priced"] += 1
            counts[classify(book, row.get(side + "_sid"), row.get(side + "_link"))] += 1
    return {"rows_on_page": len(rows), "by_book": output}


def example():
    # Fictional identifiers. These strings are compared locally and never opened.
    return [
        dict(sport_key="americanfootball_nfl", bookmaker="draftkings",
             over_price=-110, over_sid="MOCK#1", under_price=None,
             over_link="https://sportsbook.draftkings.com/event/123456?outcomes=MOCK%231"),
        dict(sport_key="americanfootball_nfl", bookmaker="fanduel",
             over_price=102, over_sid=42, under_price=-115,
             over_link="https://sportsbook.fanduel.com/addToBetslip?marketId=1.23&selectionId=42"),
    ]


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Use python3 check_props.py --demo or python3 check_props.py props.json")
    try:
        demo = sys.argv[1] == "--demo"
        if demo:
            items = example()
        else:
            with Path(sys.argv[1]).open("rb") as source:
                data = source.read(32 * 1024 * 1024 + 1)
            if len(data) > 32 * 1024 * 1024:
                sys.exit("File exceeds 32 MiB. Check a smaller page.")
            items = json.loads(data.decode("utf-8-sig"))
        print(json.dumps({"fictional_demo": demo, **summarize(items)}, indent=2))
    except (ValueError, OSError, RecursionError):
        sys.exit("Expected an ungrouped NFL JSON array with American prices from DraftKings or FanDuel.")
