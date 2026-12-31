"""ParlayAPI NBA odds stream stopwatch. Default is a fictional offline run.

Python 3.9+. Use --live ONLY with an authorized Business or higher key.
One HTTPS request, no redirects, retries or saved credentials. Output contains
elapsed times and counters only. No player, event, price or account data.
"""
import argparse
import getpass
import http.client
import json
import sys
import time
import warnings

SPORT = "basketball_nba"
PATH = "/v1/sse/odds/" + SPORT + "?kinds=game&limit=100"
WINDOW = 30
FRAME_CAP = 200
LINE_CAP = 1024 * 1024
BYTE_CAP = 4 * LINE_CAP


def qualifies(row):
    """Narrow combined game moneyline check, not a coverage or validity guarantee."""
    if not isinstance(row, dict) or row.get("kind") != "game":
        return False
    if row.get("sport_key", SPORT) != SPORT:
        return False
    if row.get("market_key") not in ("moneyline", "h2h", "ml", "money_line"):
        return False
    if row.get("action") == "remove" or row.get("available", True) is not True:
        return False
    for field in ("event_id", "bookmaker", "home_team"):
        if not isinstance(row.get(field), str) or not row[field].strip():
            return False
    price = row.get("home_ml")
    return type(price) is int and 100 <= abs(price) <= 2**53 - 1


def fresh(mode):
    return dict(schema="parlay-odds-timer-1", mode=mode, connected_ms=None,
                snapshot_price_ms=None, update_price_ms=None, heartbeats=0,
                partial_snapshot=False, end_ms=0, stop="no_frames")


def observe(result, frame, elapsed):
    """Return True when the run must stop."""
    result["end_ms"] = elapsed
    if not isinstance(frame, dict):
        raise ValueError()
    kind = frame.get("type")
    if kind == "stream_closed":
        result["stop"] = "server_closed"
        return True
    if frame.get("sport_key") != SPORT:
        raise ValueError()
    if kind == "connected" and result["connected_ms"] is None:
        result["connected_ms"] = elapsed
        return False
    if result["connected_ms"] is None:
        raise ValueError()
    if kind == "heartbeat":
        result["heartbeats"] += 1
        return False
    if kind not in ("initial_state", "odds_update"):
        raise ValueError()
    rows = frame.get("data")
    if (not isinstance(rows, list) or type(frame.get("count")) is not int
            or frame["count"] != len(rows) or not all(isinstance(row, dict) for row in rows)):
        raise ValueError()
    if kind == "initial_state":
        if frame.get("truncated") is not False or frame.get("snapshot_complete") is not True:
            result["partial_snapshot"] = True
        if result["snapshot_price_ms"] is None and any(map(qualifies, rows)):
            result["snapshot_price_ms"] = elapsed
    elif any(map(qualifies, rows)):
        result["update_price_ms"] = elapsed
        result["stop"] = "update"
        return True
    return False


def example():
    result = fresh("example")
    row = dict(kind="game", market_key="h2h", home_team="Harbor", event_id="demo",
               bookmaker="Fictional", home_ml=-115)
    for ms, frame in [
        (210, dict(type="connected")),
        (680, dict(type="initial_state", count=1, data=[row], truncated=True)),
        (5200, dict(type="heartbeat")),
        (6800, dict(type="odds_update", count=1, data=[dict(row, action="remove")])),
        (8200, dict(type="odds_update", count=1, data=[row])),
    ]:
        if observe(result, dict(frame, sport_key=SPORT), ms):
            break
    return result


def read_stream(response, result, started):
    # The current endpoint emits one JSON data field per SSE event.
    payload = None
    total = frames = 0
    while True:
        line = response.readline(LINE_CAP + 1)
        elapsed = (time.monotonic_ns() - started) // 1_000_000
        result["end_ms"] = elapsed
        total += len(line)
        if elapsed >= WINDOW * 1000:
            result["stop"] = "window"
            return
        if len(line) > LINE_CAP or total > BYTE_CAP:
            result["stop"] = "byte_limit"
            return
        if not line:
            result["stop"] = "eof"
            return
        line = line.rstrip(b"\r\n")
        if line.startswith(b"data:"):
            if payload is not None:
                raise ValueError()
            payload = line[5:]
        elif not line and payload is not None:
            if observe(result, json.loads(payload), elapsed):
                return
            payload = None
            frames += 1
            if frames >= FRAME_CAP:
                result["stop"] = "frame_limit"
                return


def refusal_message(status):
    # Keep server text and private payment links out of shared terminal logs.
    hints = {
        401: "Check the API key for this account. Enter it only at the private prompt.",
        402: ("Check your plan and any unpaid invoice at https://parlay-api.com/dashboard/billing "
              "before changing plans. Standard odds streaming starts with Business."),
        403: "Check your remaining credits at https://parlay-api.com/dashboard.",
        422: "Check the request parameters against the current timer example.",
        429: "Close idle streams and wait before reconnecting. Respect Retry-After if provided.",
    }
    fallback = "Try again later." if 500 <= status < 600 else "Check the HTTP status before another run."
    return f"HTTP {status}. Stopped. {hints.get(status, fallback)}"


def measure(key):
    if not key or not key.isascii() or not key.isprintable() or any(c.isspace() for c in key):
        raise ValueError()
    result = fresh("live")
    conn = http.client.HTTPSConnection("parlay-api.com", timeout=10)
    started = time.monotonic_ns()
    try:
        conn.request("GET", PATH, headers={"X-API-Key": key, "Accept": "text/event-stream"})
        with conn.getresponse() as response:
            if response.status != 200:
                raise SystemExit(refusal_message(response.status))
            if response.headers.get_content_type() != "text/event-stream":
                raise ValueError()
            read_stream(response, result, started)
    finally:
        conn.close()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--live", action="store_true", help="one authenticated Business+ NBA odds stream")
    if not parser.parse_args().live:
        return example()
    if not sys.stdin.isatty():
        raise SystemExit("Use an interactive terminal for the private key prompt.")
    with warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        key = getpass.getpass("Business+ key for one NBA odds stream (hidden): ")
    return measure(key)


if __name__ == "__main__":
    try:
        print(json.dumps(main(), indent=2))
    except (OSError, EOFError, ValueError, RecursionError, http.client.HTTPException,
            getpass.GetPassWarning, KeyboardInterrupt):
        sys.exit("Stopped without a timing report. Check your input, access or connection. No retry.")
