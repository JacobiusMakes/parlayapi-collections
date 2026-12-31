"""Exercise the distributed shell commands with HTTPie against a loopback scoreboard."""
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import subprocess
import tempfile
import threading
import unittest
from urllib.parse import urlsplit


SCRIPT = Path(__file__).with_name("keyless.sh")


class KeylessTests(unittest.TestCase):
    def setUp(self):
        self.seen = []
        self.statuses = []
        seen, statuses = self.seen, self.statuses

        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                length = int(self.headers.get("Content-Length", 0))
                seen.append((self.path, self.rfile.read(length), (self.headers.get("Authorization"), self.headers.get("X-API-Key"))))
                status = statuses.pop(0) if statuses else 200
                self.send_response(status)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(b'{"fixture":true}')

            def log_message(self, *args):
                pass

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        worker = threading.Thread(target=self.server.serve_forever, daemon=True)
        worker.start()
        self.addCleanup(worker.join)
        self.addCleanup(self.server.server_close)
        self.addCleanup(self.server.shutdown)
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.script = Path(folder.name) / "keyless.sh"
        self.script.write_text(SCRIPT.read_text().replace("https://parlay-api.com",
                               f"http://127.0.0.1:{self.server.server_port}"))
        self.env = {**os.environ, "HTTPIE_CONFIG_DIR": folder.name, "NO_PROXY": "127.0.0.1"}

    def run_cli(self, *args):
        return subprocess.run(["sh", str(self.script), *args], input=b"piped input stays local",
                              capture_output=True, env=self.env, timeout=35)

    def test_keyless_file_has_no_hidden_keyed_commands(self):
        for marker in ("X-API-Key", "$PARLAYAPI_KEY", "/v1/account", "/v1/usage"):
            self.assertNotIn(marker.lower(), SCRIPT.read_text().lower())

    def test_first_reads_one_scoreboard_without_a_body(self):
        response = self.run_cli("--first")
        self.assertEqual(response.returncode, 0, response.stderr)
        self.assertEqual(json.loads(response.stdout), {"fixture": True})
        self.assertEqual(self.seen, [("/v1/sandbox/sports/americanfootball_nfl/scores", b"", (None, None))])

    def test_all_stops_on_rate_limit(self):
        self.statuses.extend([200, 429])
        self.assertEqual(self.run_cli("--all").returncode, 4)
        self.assertEqual(len(self.seen), 2)
        path = urlsplit(self.seen[1][0])
        self.assertEqual(path.path, "/v1/sandbox/sports/americanfootball_nfl/odds")
        self.assertIn("regions=us", path.query)

    def test_default_runs_all_catalogued_gets(self):
        response = self.run_cli()
        self.assertEqual(response.returncode, 0, response.stderr)
        expected = [urlsplit(line.split(" GET ")[1].split()[0]).path
                    for line in SCRIPT.read_text().splitlines() if line.startswith("http ")]
        self.assertEqual(len(expected), 16)
        self.assertEqual([urlsplit(path).path for path, _, _ in self.seen], expected)
        self.assertTrue(all(body == b"" and auth == (None, None) for _, body, auth in self.seen))

    def test_single_server_error_and_invalid_arguments(self):
        self.statuses.append(503)
        self.assertEqual(self.run_cli("--first").returncode, 5)
        for args in (("--typo",), ("--first", "--all")):
            self.assertEqual(self.run_cli(*args).returncode, 2)
        self.assertEqual(len(self.seen), 1)


if __name__ == "__main__":
    unittest.main()
