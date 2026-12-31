"""Private companion to the HTTPie collection. Run with python3 -I."""
import getpass
import http.client
import json
import sys
import warnings


def unique_fields(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError
    return result


def balance():
    # Do not let getpass fall back to reading an echoed key.
    with warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        key = getpass.getpass("ParlayAPI key (hidden): ")
    if not key or not key.isascii() or not key.isprintable() or " " in key:
        raise ValueError

    conn = http.client.HTTPSConnection("parlay-api.com", timeout=10)
    try:
        conn.request("GET", "/v1/usage", headers={"X-API-Key": key})
        response = conn.getresponse()
        if response.status != 200:
            raise ValueError
        data = json.loads(response.read(), object_pairs_hook=unique_fields)
    finally:
        conn.close()

    if not isinstance(data, dict) or "error" in data:
        raise ValueError
    left = data.get("credits_remaining")
    if type(left) is not int or left < 0:
        raise ValueError
    return left


def main():
    if len(sys.argv) != 1 or not sys.stdin.isatty():
        sys.exit("Run python3 -I httpie/balance.py in a terminal without arguments or pipes.")
    print("One usage check costs zero credits and may start a first-use trial.", file=sys.stderr)
    try:
        print(balance())
    except (Exception, KeyboardInterrupt):
        # Never print an exception containing private request or response data.
        sys.exit("Balance unknown. Check https://parlay-api.com/dashboard")


if __name__ == "__main__":
    main()
