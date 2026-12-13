"""One fictional game, one book and one home moneyline. Not a wire decoder."""
import json
import sys
from pathlib import Path


def whole(value):
    return type(value) is int and abs(value) <= 2**53 - 1


def replay(events, max_age=5):
    if not isinstance(events, list) or not whole(max_age) or max_age < 0:
        raise ValueError("Expected a list and an age in whole seconds")
    ready, last, seen, price = False, -1, None, None
    results = []
    for event in events:
        second, kind = event["second"], event["kind"]
        if not whole(second) or second < 0 or second <= last:
            raise ValueError("Expected increasing local seconds")
        last = second
        if kind in ("disconnect", "seed"):
            price = seen = None
            ready = kind == "seed" and event.get("complete") is True
        if kind in ("seed", "update"):
            rows = event.get("rows")
            if not isinstance(rows, list):
                raise ValueError("Rows missing")
            matches = [r for r in rows if isinstance(r, dict)
                       and r.get("event_id") == "game-7" and r.get("bookmaker") == "North"]
            if ready and (kind == "seed" or matches):
                row = matches[0] if len(matches) == 1 else {}
                value = row.get("home_ml")
                usable = (row.get("home_team") == "Mesa" and row.get("away_team") == "Harbor"
                          and row.get("available", True) is True
                          and row.get("action", "upsert") == "upsert"
                          and whole(value) and abs(value) >= 100)
                price = value if usable else None
                seen = second if usable else None
        elif kind != "heartbeat" and kind != "disconnect":
            raise ValueError("Unknown replay event")
        age = None if seen is None else second - seen
        display = price if ready and age is not None and age <= max_age else None
        results.append(dict(second=second, ready=ready, age=age, display=display))
    return results


if __name__ == "__main__":
    data = json.loads(Path(__file__).with_name("possession.json").read_text(encoding="utf-8"))
    print(json.dumps(replay(data, int(sys.argv[1]) if len(sys.argv) > 1 else 5)))
