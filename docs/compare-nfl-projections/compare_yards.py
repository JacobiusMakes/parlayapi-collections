"""Compare two frozen receiving-yard projections locally with Python 3.9+.

Run python3 compare_yards.py [file] or pipe in headerless CSV or TSV.
Each game has one preselected receiver: game_id,original,revised,final.
Leave missing numbers blank. All error sums are hundredths of a yard.
"""

import json
import re
import sys


MAX_BYTES = 128 * 1024
MAX_ROWS = 1000
GAME_ID = re.compile(r"[A-Za-z0-9_.:-]{1,64}")
NUMBER = re.compile(r"[+-]?[0-9]{1,4}(?:\.[0-9]{1,2})?")


def hundredths(cell, line):
    if not cell:
        return None
    if not NUMBER.fullmatch(cell):
        raise ValueError(f"Line {line}: invalid yardage.")
    whole, _, fraction = cell.partition(".")
    return int(whole + fraction.ljust(2, "0"))


def compare(data):
    if len(data) > MAX_BYTES:
        raise ValueError("Input exceeds 128 KiB.")

    totals = dict(rows=0, original_n=0, revised_n=0, paired_n=0,
                  original_sum=0, revised_sum=0, paired_original_sum=0,
                  paired_revised_sum=0, fallback_sum=0, closer=0, farther=0, tied=0)
    games = set()
    delimiter = None
    for line, raw in enumerate(re.split(rb"\r\n?|\n", data), start=1):
        try:
            row = raw.decode("utf-8")
        except UnicodeDecodeError:
            raise ValueError(f"Line {line}: invalid UTF-8.") from None
        if not row.strip(" \t"):
            continue
        if totals["rows"] >= MAX_ROWS:
            raise ValueError(f"Line {line}: maximum {MAX_ROWS} games.")
        if delimiter is None:
            delimiter = "," if "," in row else "\t"
        # Split first, since a trailing tab is a missing final score.
        cells = [cell.strip(" ") for cell in row.split(delimiter)]
        if len(cells) != 4:
            raise ValueError(f"Line {line}: expected four columns.")
        if not GAME_ID.fullmatch(cells[0]):
            raise ValueError(f"Line {line}: invalid game ID.")
        game = cells[0].lower()
        if game in games:
            raise ValueError(f"Line {line}: duplicate game ID.")
        games.add(game)
        original, revised, final = (hundredths(cell, line) for cell in cells[1:])
        totals["rows"] += 1
        if final is None:
            continue

        if revised is not None:
            revised_error = abs(revised - final)
            totals["revised_n"] += 1
            totals["revised_sum"] += revised_error
        if original is None:
            continue
        original_error = abs(original - final)
        totals["original_n"] += 1
        totals["original_sum"] += original_error
        # Fallback keeps exactly the games scored by the original.
        if revised is None:
            totals["fallback_sum"] += original_error
            continue
        totals["fallback_sum"] += revised_error
        totals["paired_n"] += 1
        totals["paired_original_sum"] += original_error
        totals["paired_revised_sum"] += revised_error
        if revised_error < original_error:
            totals["closer"] += 1
        elif revised_error > original_error:
            totals["farther"] += 1
        else:
            totals["tied"] += 1

    if not games:
        raise ValueError("Expected at least one game.")
    return totals


def main(args):
    if len(args) > 1:
        sys.exit("Usage: python3 compare_yards.py [file]")
    try:
        if not args or args == ["-"]:
            data = sys.stdin.buffer.read(MAX_BYTES + 1)
        else:
            with open(args[0], "rb") as source:
                data = source.read(MAX_BYTES + 1)
    except (OSError, ValueError):
        sys.exit("Could not read input.")
    try:
        result = compare(data)
    except ValueError as error:
        sys.exit(str(error))
    print(json.dumps(result, separators=(",", ":")))


if __name__ == "__main__":
    main(sys.argv[1:])
