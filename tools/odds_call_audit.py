"""Review possible repeated charges locally. Python 3.9+, no network or API key.

Provide one row per successful billable game odds request. Use one complete
billing month for monthly totals. Exclude failures, nonbillable calls and
duplicate log entries. The file cannot establish those conditions itself.

Export at_utc,scope,request,credits. For --by-process add a fifth column,
process. Give each reader a made-up number from 1 to 99. Keep the mapping
private. Do not use real process IDs. Use the actual request timestamp
without rounding. Assign a different scope alias to each account, permission
boundary or independent snapshot requirement. Assign a different request alias
to each distinct normalized request, including all result-affecting parameters.
Never include real URLs, keys, headers or customer identifiers. Use actual
integer credits billed per call. Use YYYY-MM-DDTHH:MM:SSZ with optional
1–9 fractional digits before Z. Aliases are case-sensitive, 1–64 characters
from A–Z, a–z, 0–9, underscore or hyphen. Credits range from 1 to 999999999
without leading zeroes. Review matches before deciding whether one
authorized response could have served every reader.
"""

import argparse
import csv
from datetime import datetime
import io
import json
import re
import sys


HEADER = "at_utc,scope,request,credits"
DEMO = HEADER + """
2026-01-03T19:00:00.000Z,desk_a,nba_three_markets,3
2026-01-03T19:00:00.000Z,desk_a,nba_three_markets,3
2026-01-03T19:00:00.000Z,desk_a,nba_three_markets,3
2026-01-03T19:00:00.001Z,desk_a,nba_three_markets,3
2026-01-03T19:00:00.000Z,desk_b,nba_three_markets,3
2026-01-03T19:00:00.000Z,desk_a,nfl_moneyline,1
"""
UTC = re.compile(r"([0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2})(?:\.([0-9]{1,9}))?Z")
ALIAS = re.compile(r"[A-Za-z0-9_-]{1,64}")
COST = re.compile(r"[1-9][0-9]{0,8}")


def instant(value):
    match = UTC.fullmatch(value)
    if not match or match[1][11:13] > "23":
        raise ValueError
    # Validate calendar dates, preserving nanoseconds beyond datetime precision.
    second = datetime.fromisoformat(match[1])
    return second, (match[2] or "").ljust(9, "0")


def audit(stream):
    """Return the original six totals for a four-column log."""
    return summarize(stream, by_process=False)[0]


def summarize(stream, by_process, matches=None):
    """Count billed work by reader without changing which calls can match."""
    header = HEADER + (",process" if by_process else "")
    if stream.readline(256).rstrip("\r\n") != header:
        raise ValueError
    seen = {}
    # The same call can appear twice within one reader and across readers.
    # Count internal repeats first so no excess charge is counted twice.
    readers = {}
    observed = {}
    calls = credits = shared_credits = 0
    while True:
        line = stream.readline(256)
        if not line:
            break
        if len(line) == 256 or calls >= 100_000:
            raise ValueError
        fields = next(csv.reader([line], strict=True))
        if by_process:
            if len(fields) != 5 or not re.fullmatch(r"[1-9][0-9]?", fields[-1]):
                raise ValueError
            slot = int(fields.pop())
        timestamp, scope, request, amount = fields
        if not (ALIAS.fullmatch(scope) and ALIAS.fullmatch(request) and COST.fullmatch(amount)):
            raise ValueError
        key = (instant(timestamp), scope, request)
        cost = int(amount)
        # The header is line 1. Matching lines refer to this export, in file order.
        number = calls + 2
        if key not in seen:
            seen[key] = cost, number
            shared_credits += cost
        elif cost != seen[key][0]:
            raise ValueError
        elif matches is not None and len(matches) < 20:
            first = seen[key][1]
            kind = ""
            if by_process:
                internal = observed.get((slot, key))
                kind = " | same process" if internal else " | across processes"
                first = internal or first
            matches.append(f"Line {number} matches line {first}{kind}")
        if by_process:
            reader = readers.setdefault(slot, dict(calls=0, credits=0, repeats=0, repeated=0))
            reader["calls"] += 1
            reader["credits"] += cost
            if (slot, key) in observed:
                reader["repeats"] += 1
                reader["repeated"] += cost
            else:
                observed[slot, key] = number
        calls += 1
        credits += cost
    if not calls:
        raise ValueError
    totals = dict(calls=calls, credits=credits, duplicate_calls=calls - len(seen),
                  duplicate_credits=credits - shared_credits, shared_calls=len(seen),
                  shared_credits=shared_credits)
    return totals, readers


def demo_csv(by_process):
    if not by_process:
        return DEMO
    slots = (1, 2, 2, 3, 3, 1)
    rows = DEMO.splitlines()[1:]
    return HEADER + ",process\n" + "".join(
        f"{row},{slot}\n" for row, slot in zip(rows, slots)
    )


def print_readers(totals, readers):
    extra_calls = totals["duplicate_calls"]
    extra_credits = totals["duplicate_credits"]
    for slot in sorted(readers, key=lambda k: (-readers[k]["credits"], k)):
        row = readers[slot]
        print(f"Process {slot} | calls {row['calls']:,} | credits {row['credits']:,} | "
              f"internal repeats {row['repeats']:,} | repeat credits {row['repeated']:,}")
        extra_calls -= row["repeats"]
        extra_credits -= row["repeated"]
    print(f"Across processes | calls {extra_calls:,} | credits {extra_credits:,}")
    print("Across processes counts additional matches after internal repeats are removed.")


class Parser(argparse.ArgumentParser):
    def error(self, message):
        # Do not repeat unexpected arguments, which may contain private data.
        self.exit(2, "Use --demo or one local CSV path, optionally with --by-process, --show-lines or --json.\n")


def main(argv=None):
    parser = Parser(prog="odds_call_audit.py", description=__doc__, allow_abbrev=False)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--demo", action="store_true", help="Use six fictional calls")
    source.add_argument("path", nargs="?", help="Local redacted CSV file")
    parser.add_argument("--json", action="store_true", help="Print only the six totals")
    parser.add_argument("--by-process", action="store_true",
                        help="Read a fifth process column. Show the split only in plain text.")
    parser.add_argument("--show-lines", action="store_true",
                        help="Print the first 20 matching CSV line pairs in plain text only.")
    args = parser.parse_args(argv)
    matches = [] if args.show_lines and not args.json else None
    try:
        if not args.demo and ("://" in args.path or args.path.startswith(("//", "\\\\"))):
            raise ValueError
        with (io.StringIO(demo_csv(args.by_process)) if args.demo else open(args.path, encoding="utf-8", newline="")) as stream:
            totals, readers = summarize(stream, args.by_process, matches)
    except (OSError, ValueError, csv.Error):
        header = HEADER + (",process" if args.by_process else "")
        print(f"Could not audit file. Check the exact header {header} "
              "and 1–100000 redacted rows. Use valid UTC timestamps ending in Z, "
              "short aliases and consistent positive integer charges.", file=sys.stderr)
        return 2
    if args.json:
        print(json.dumps(totals))
    else:
        print("Fictional example" if args.demo else "File totals")
        print("Recorded: {calls:,} calls, {credits:,} credits".format(**totals))
        print("Repeated calls to review: {duplicate_calls:,} calls, {duplicate_credits:,} credits".format(**totals))
        print("If all matches can share: {shared_calls:,} calls, {shared_credits:,} credits".format(**totals))
        if args.by_process:
            print_readers(totals, readers)
        if matches is not None:
            print(f"Showing {len(matches)} of {totals['duplicate_calls']} repeats in file order. "
                  "CSV header is line 1.")
            for pair in matches:
                print(pair)
        print("Check permission boundaries and timestamp precision before sharing any result.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
