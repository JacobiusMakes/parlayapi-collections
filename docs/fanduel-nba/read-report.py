"""Print the qualifying pairs from a saved FanDuel NBA sample report."""
import argparse
import json
from pathlib import Path


def summary(report):
    if not isinstance(report, dict) or report.get("sport_key") != "basketball_nba" or report.get("bookmaker_key") != "fanduel":
        raise ValueError("Expected a FanDuel NBA report from the sample reader.")
    rows = report.get("rows")
    mode = report.get("mode")
    if mode not in ("public", "fictional") or not isinstance(rows, list) or len(rows) > 5:
        raise ValueError("Unrecognized report.")
    output = []
    ids = set()
    for row in rows:
        if not isinstance(row, dict) or row.get("state") not in ("pair", "incomplete", "absent", "unknown"):
            raise ValueError("Unrecognized event classification.")
        if any(not isinstance(row.get(key), str) or not row[key].strip() for key in ("id", "home", "away")):
            raise ValueError("Missing event identity.")
        if row["id"] in ids or row["home"].strip().casefold() == row["away"].strip().casefold():
            raise ValueError("Duplicate event or team identity.")
        ids.add(row["id"])
        if row["state"] == "pair":
            away, home = row.get("away_price"), row.get("home_price")
            if any(type(price) is not int or not (100 <= abs(price) <= 2**53 - 1) for price in (away, home)):
                raise ValueError("Invalid American price in a reported pair.")
            output.append(f"{row['away']} {away:+d} at {row['home']} {home:+d}")
    for key, actual in (("returned_events", len(rows)), ("events_with_pairs", len(output))):
        if type(report.get(key)) is not int or report[key] != actual:
            raise ValueError("Report counts disagree with its rows.")
    return [f"{mode.capitalize()} sample: {len(output)} of {len(rows)} games with both team prices.", *output]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("file", type=Path, help="JSON report downloaded from the sample reader")
    args = parser.parse_args()
    try:
        lines = summary(json.loads(args.file.read_bytes()))
    except (ValueError, OSError) as error:
        parser.exit(1, f"Could not read the report: {error}\n")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
