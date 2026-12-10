"""Build the single-request Postman collection from the browser's NBA classifier."""
import argparse
import json
from pathlib import Path

directory = Path(__file__).resolve().parents[1] / "docs" / "fanduel-nba"
target = directory / "fanduel.postman_collection.json"
classifier = (directory / "compare.mjs").read_text()
script = [line.removeprefix("export ") for line in classifier.splitlines()]
script.extend("""
pm.test("The NBA preview returned HTTP 200", () => pm.response.to.have.status(200));
if (pm.response.code === 200) {
  let report;
  pm.test("The NBA response identifies each returned game", () => {
    report = inspect(pm.response.json());
  });
  if (report) {
    console.log("FanDuel pairs: " + report.events_with_pairs + " of " + report.returned_events, report.rows);
    pm.test(report.events_with_pairs + " of " + report.returned_events + " games show both team prices", () => {
      pm.expect(report.returned_events).to.equal(pm.response.json().events.length);
    });
  }
}
""".strip().splitlines())
collection = {
    "info": {
        "name": "Check FanDuel in one public NBA sample",
        "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
        "description": "Send one public request. The test results count complete FanDuel moneyline pairs. Open the Postman Console for the event rows and available market timestamps."
    },
    "auth": {"type": "noauth"},
    "variable": [{"key": "baseUrl", "value": "https://parlay-api.com"}],
    "item": [{
        "name": "Check both NBA team prices",
        "request": {"method": "GET", "url": "{{baseUrl}}/v1/try/basketball_nba/odds"},
        "event": [{"listen": "test", "script": {"type": "text/javascript", "exec": script}}]
    }]
}
expected = json.dumps(collection, indent=2) + "\n"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--check", action="store_true")
if parser.parse_args().check:
    if target.read_text() != expected:
        raise SystemExit("Regenerate the FanDuel Postman collection.")
else:
    target.write_text(expected)
