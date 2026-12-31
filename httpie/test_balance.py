"""Private balance checks, entirely offline."""
from contextlib import redirect_stderr, redirect_stdout
from http.client import IncompleteRead
from io import StringIO
import unittest
from unittest.mock import patch
import warnings

import balance


class BalanceTests(unittest.TestCase):
    def exercise(self, body=b'{"credits_remaining":0}', status=200, key="dummy-private",
                 terminal=True, args=(), expected=None):
        out, err = StringIO(), StringIO()
        with patch.object(balance.sys, "argv", ["balance.py", *args]), \
                patch.object(balance.sys.stdin, "isatty", return_value=terminal), \
                patch.object(balance.getpass, "getpass", return_value=key) as prompt, \
                patch.object(balance.http.client, "HTTPSConnection") as connect, \
                redirect_stdout(out), redirect_stderr(err):
            if callable(key) or isinstance(key, BaseException):
                prompt.side_effect = key
            conn = connect.return_value
            reply = conn.getresponse.return_value
            reply.status = status
            if isinstance(body, BaseException):
                reply.read.side_effect = body
            else:
                reply.read.return_value = body
            if expected is None:
                with self.assertRaises(SystemExit) as failure:
                    balance.main()
                self.assertNotEqual(failure.exception.code, 0)
                self.assertEqual(out.getvalue(), "")
                err.write(str(failure.exception))
            else:
                balance.main()
                self.assertEqual(out.getvalue(), str(expected) + "\n")
            self.assertNotIn("private", err.getvalue())
            self.assertNotIn("private", out.getvalue())
            if args or not terminal:
                prompt.assert_not_called()
            if not terminal or args or key != "dummy-private":
                connect.assert_not_called()
                return
            connect.assert_called_once_with("parlay-api.com", timeout=10)
            conn.request.assert_called_once_with("GET", "/v1/usage", headers={"X-API-Key": key})
            conn.close.assert_called_once_with()

    def test_balance_only(self):
        self.exercise(expected=0)
        self.exercise(b'{"email":"private","key_prefix":"private","credits_remaining":1250}', expected=1250)

    def test_protocol_errors_are_unknown(self):
        for status in (301, 403, 429, 503):
            with self.subTest(status=status):
                self.exercise(status=status)
        for body in (IncompleteRead(b'{"credits_remaining":0}', 10), TimeoutError("private"),
                     b'["private"]', b'{}', b'{"error":"private","credits_remaining":0}',
                     b'{"credits_remaining":10,"credits_remaining":0}', b'{}{}', b'{"private"'):
            with self.subTest(body=body):
                self.exercise(body)
        for value in (b'null', b'false', b'-1', b'0.5', b'"0"'):
            self.exercise(b'{"credits_remaining":' + value + b'}')

    def test_input_safety(self):
        def echo_fallback(prompt):
            warnings.warn("private", balance.getpass.GetPassWarning)
            return "dummy-private"

        for key in ("", " ", "key value", "key\n", "é", KeyboardInterrupt(), EOFError(), echo_fallback):
            self.exercise(key=key)
        self.exercise(terminal=False)
        self.exercise(args=["dummy-private"])


if __name__ == "__main__":
    unittest.main()
