"""Standard-library tests of the published clock, with no external requests."""
import importlib.util
import io
import json
import unittest
from email.message import Message
from pathlib import Path
from unittest.mock import patch

target = Path(__file__).parents[1] / "docs/odds-stream-timing/odds_timer.py"
spec = importlib.util.spec_from_file_location("odds_timer", target)
timer = importlib.util.module_from_spec(spec)
spec.loader.exec_module(timer)
row = dict(event_id="fictional", bookmaker="North", home_team="Harbor",
           market_key="h2h", home_ml=115, kind="game")


def frame(kind, **kw):
    return {"type": kind, "sport_key": timer.SPORT, **kw}


def event(kind, **kw):
    return b"data: " + json.dumps(frame(kind, **kw)).encode() + b"\r\n\r\n"


class ClockTests(unittest.TestCase):
    def test_default_has_no_connection(self):
        with patch.object(timer.http.client, "HTTPSConnection") as connect, patch("sys.argv", ["timer"]):
            data = timer.main()
        connect.assert_not_called()
        self.assertEqual([data[k] for k in ("connected_ms", "snapshot_price_ms", "update_price_ms")],
                         [210, 680, 8200])
        self.assertEqual(data["heartbeats"], 1)
        self.assertTrue(data["partial_snapshot"])

    def test_empty_or_withdrawn_rows_never_count(self):
        for change in [dict(action="remove"), dict(available=False), dict(available=None),
                       dict(home_ml=False), dict(home_ml=0), dict(home_ml=99),
                       dict(kind="prop"), dict(market_key="spread"), dict(event_id=""),
                       dict(home_team=" "), dict(bookmaker=None), dict(sport_key="other")]:
            self.assertFalse(timer.qualifies(dict(row, **change)))

    def test_quiet_stream_and_partial_frame(self):
        data = timer.fresh("live")
        buf = event("connected") + event("heartbeat") + event("odds_update", data=[row], count=1)[:-2]
        timer.read_stream(io.BytesIO(buf), data, timer.time.monotonic_ns())
        self.assertEqual(data["stop"], "eof")
        self.assertIsNone(data["update_price_ms"])
        self.assertEqual(data["heartbeats"], 1)

    def test_match_only_the_first_priced_update(self):
        frames = [event("connected"), event("initial_state", data=[row], count=1, truncated=True),
                  event("odds_update", data=[dict(row, action="remove")], count=1), event("heartbeat"),
                  event("odds_update", data=[], count=0), event("odds_update", data=[row], count=1)]
        stream = io.BytesIO(b"".join(frames) + b"ignored")
        data = timer.fresh("live")
        with patch.object(timer.time, "monotonic_ns", side_effect=[i*1000000 for i in range(12)]):
            timer.read_stream(stream, data, 0)
        self.assertEqual(data["stop"], "update")
        self.assertEqual(data["snapshot_price_ms"], 3)
        self.assertEqual(data["update_price_ms"], 11)
        self.assertEqual(stream.read(), b"ignored")
        self.assertNotIn("Harbor", json.dumps(data))

    def test_invalid_frame_is_not_a_measurement(self):
        for data in [dict(count=0, data=[row]), dict(count=1, data=[None]),
                     dict(count=1, data=[row], sport_key="x")]:
            result = timer.fresh("live")
            timer.observe(result, frame("connected"), 5)
            with self.assertRaises(ValueError):
                timer.observe(result, frame("odds_update", **data), 20)

    def test_frame_and_size_boundaries(self):
        for packet, stop in [
            (event("connected") + event("heartbeat") * 201, "frame_limit"),
            (b"X" * (timer.LINE_CAP + 1), "byte_limit"),
            (event("connected") + b":" + b"a" * (timer.LINE_CAP - 3) + b"\n"
             + (b":" + b"b" * (timer.LINE_CAP - 3) + b"\n") * 3, "byte_limit"),
        ]:
            data = timer.fresh("live")
            timer.read_stream(io.BytesIO(packet), data, timer.time.monotonic_ns())
            self.assertEqual(data["stop"], stop)
            self.assertIsNone(data["update_price_ms"])

    def test_30_second_cutoff(self):
        data = timer.fresh("live")
        with patch.object(timer.time, "monotonic_ns", return_value=30000000000):
            timer.read_stream(io.BytesIO(event("connected")), data, 0)
        self.assertEqual(data["stop"], "window")
        self.assertIsNone(data["connected_ms"])

    def test_no_redirect_no_retry_no_key_in_url_or_output(self):
        hints = {
            200: None,
            301: "Stopped",
            401: "API key",
            402: "https://parlay-api.com/dashboard/billing",
            403: "credit",
            422: "parameters",
            429: "idle streams",
            503: "later",
        }
        for status, hint in hints.items():
            payload = event("connected") + event("stream_closed") if status == 200 else b"private-invoice"
            response = io.BytesIO(payload)
            response.status = status
            response.headers = Message()
            response.headers["Content-Type"] = "text/event-stream; charset=utf-8"
            response.headers["Link"] = "<https://example.invalid/private-invoice>"
            with patch.object(timer.http.client, "HTTPSConnection") as connect:
                conn = connect.return_value
                conn.getresponse.return_value = response
                if status == 200:
                    result = timer.measure("fake-value")
                    self.assertEqual(result["stop"], "server_closed")
                    self.assertNotIn("fake-value", json.dumps(result))
                else:
                    with self.assertRaisesRegex(SystemExit, f"HTTP {status}") as stopped:
                        timer.measure("fake-value")
                    message = str(stopped.exception)
                    self.assertIn(hint, message)
                    self.assertNotIn("fake-value", message)
                    self.assertNotIn("private-invoice", message)
                    if status == 402:
                        self.assertIn("Business", message)
                        self.assertIn("invoice", message)
                    else:
                        self.assertNotRegex(message.lower(), "billing|business|upgrade")
                connect.assert_called_once_with("parlay-api.com", timeout=10)
                conn.request.assert_called_once_with(
                    "GET", "/v1/sse/odds/basketball_nba?kinds=game&limit=100",
                    headers={"X-API-Key": "fake-value", "Accept": "text/event-stream"},
                )
                conn.close.assert_called_once()
                self.assertTrue(response.closed)

    def test_private_prompt_refuses_unsafe_input(self):
        with patch.object(timer.http.client, "HTTPSConnection") as connect:
            for key in ("", " ", "invalid\nheader"):
                with self.assertRaises(ValueError):
                    timer.measure(key)
            with patch("sys.argv", ["timer", "--live"]), patch("sys.stdin.isatty", return_value=False):
                with self.assertRaises(SystemExit):
                    timer.main()
            connect.assert_not_called()


if __name__ == "__main__":
    unittest.main()
