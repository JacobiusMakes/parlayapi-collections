"""Review possible repeated charges locally. Python 3.9+, no network or API key.

Provide one row per successful billable game odds request. Use one complete
billing month for monthly totals. Exclude failures, nonbillable calls and
duplicate log entries. The file cannot establish those conditions itself.

Export only at_utc,scope,request,credits. Use the actual request timestamp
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
    """Return aggregate counts only. Reject the whole input on any invalid row."""
    if stream.readline(256).rstrip("\r\n") != HEADER:
        raise ValueError
    seen = {}
    calls = credits = shared_credits = 0
    while True:
        line = stream.readline(256)
        if not line:
            break
        if len(line) == 256 or calls >= 100_000:
            raise ValueError
        timestamp, scope, request, amount = next(csv.reader([line], strict=True))
        if not (ALIAS.fullmatch(scope) and ALIAS.fullmatch(request) and COST.fullmatch(amount)):
            raise ValueError
        key = (instant(timestamp), scope, request)
        cost = int(amount)
        if key not in seen:
            seen[key] = cost
            shared_credits += cost
        elif cost != seen[key]:
            raise ValueError
        calls += 1
        credits += cost
    if not calls:
        raise ValueError
    return dict(calls=calls, credits=credits, duplicate_calls=calls - len(seen),
                duplicate_credits=credits - shared_credits, shared_calls=len(seen),
                shared_credits=shared_credits)


class Parser(argparse.ArgumentParser):
    def error(self, message):
        # Do not repeat unexpected arguments, which may contain private data.
        self.exit(2, "Use --demo or one local CSV path, optionally with --json.\n")


def main(argv=None):
    parser = Parser(prog="odds_call_audit.py", description=__doc__, allow_abbrev=False)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("--demo", action="store_true", help="Use six fictional calls")
    source.add_argument("path", nargs="?", help="Local redacted CSV file")
    parser.add_argument("--json", action="store_true", help="Print only the six totals")
    args = parser.parse_args(argv)
    try:
        if not args.demo and ("://" in args.path or args.path.startswith(("//", "\\\\"))):
            raise ValueError
        with (io.StringIO(DEMO) if args.demo else open(args.path, encoding="utf-8", newline="")) as stream:
            totals = audit(stream)
    except (OSError, ValueError, csv.Error):
        print("Could not audit file. Check the exact header at_utc,scope,request,credits "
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
        print("Check permission boundaries and timestamp precision before sharing any result.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
