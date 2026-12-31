"""Import and run the fictional branches and an offline hourly replay in an isolated n8n CLI."""
import json
from pathlib import Path
import subprocess
import tempfile

IMAGE = "n8nio/n8n@sha256:ad0b4e4601b7bdc1bcf21aa19532001536e6db37410854a5bd8558351f08eeea"
ROOT = Path(__file__).resolve().parent
FILES = {
    "TestFictional": "parlayapi-coverage-preflight.json",
    "TestPrivate": "parlayapi-coverage-preflight-own-key.json",
}


def main():
    subprocess.run(["node", "--test", str(ROOT / "hourly.test.mjs")], check=True)
    workflows = []
    for workflow_id, filename in FILES.items():
        workflow = json.loads((ROOT / filename).read_bytes())
        assert not workflow["active"] and not workflow["pinData"]
        assert all("credentials" not in node for node in workflow["nodes"])
        workflow["id"] = workflow_id
        workflows.append(workflow)

    # Import the actual inactive workflow, but only execute its isolated copy.
    hourly = json.loads((ROOT / "odds-to-sheet-or-message-hourly.json").read_bytes())
    assert not hourly["active"] and not hourly["pinData"]
    assert all("credentials" not in node for node in hourly["nodes"])
    hourly["id"] = "HourlyImport"
    workflows.append(hourly)
    replay = json.loads(json.dumps(hourly))
    replay["id"] = "HourlyFixture"
    replay["name"] = "Offline NBA moneyline test"
    # Keep the actual manual entry point. Only replace the outbound call.
    fetch = next(node for node in replay["nodes"] if node["name"] == "Get NBA moneylines")
    fetch.update(type="n8n-nodes-base.code", typeVersion=2, parameters={
        "mode": "runOnceForAllItems",
        "jsCode": """
const now = Date.now();
const book = (key, last_update, price) => ({
  key, last_update, markets: [{ key: 'h2h', outcomes: [
    {name: 'Owls', price}, {name: 'Stars', price: -120}
  ]}]
});
return [{json: { home_team: 'Owls', away_team: 'Stars',
  commence_time: new Date(now + 3600000).toISOString(),
  bookmakers: [book('missing', null, 210), book('next', new Date(now + 600000).toISOString(), 180),
    book('north', new Date(now - 1000).toISOString(), 110)] }}];
""",
    })
    assert all(node["type"] != "n8n-nodes-base.httpRequest" for node in replay["nodes"])
    workflows.append(replay)

    script = """
set -eu
n8n import:workflow --input=/fixtures/imports.json
for workflow in TestFictional TestPrivate HourlyFixture; do
  echo "CASE $workflow"
  n8n execute --id "$workflow" --rawOutput
done
"""
    with tempfile.TemporaryDirectory() as scratch:
        directory = Path(scratch)
        directory.chmod(0o755)
        inputs = directory / "imports.json"
        inputs.write_text(json.dumps(workflows))
        inputs.chmod(0o644)
        result = subprocess.run(
            ["docker", "run", "--rm", "--network", "none", "--memory", "1200m",
             "--cpus", "1", "--pids-limit", "128",
             "--mount", f"type=bind,src={directory},dst=/fixtures,readonly",
             "--tmpfs", "/home/node/.n8n:rw,uid=1000,gid=1000,mode=0700,size=128m",
             "-e", "N8N_DIAGNOSTICS_ENABLED=false", "-e", "N8N_VERSION_NOTIFICATIONS_ENABLED=false",
             "--entrypoint", "sh", IMAGE, "-c", script],
            stdout=subprocess.PIPE, text=True, check=True,
        )
    cases = result.stdout.split("\nCASE ")[1:]
    expected = [*FILES, "HourlyFixture"]
    assert len(cases) == len(expected)
    for case, expected_id in zip(cases, expected):
        workflow_id = case.splitlines()[0]
        assert workflow_id == expected_id
        start = case.index("\n{\n") + 1
        execution, _ = json.JSONDecoder().raw_decode(case[start:])
        assert execution["finished"] and execution["status"] == "success"
        nodes = execution["data"]["resultData"]["runData"]
        assert "Own-key odds request" not in nodes
        if workflow_id == "HourlyFixture":
            assert "Test once" in nodes and "Every hour" not in nodes
            results = nodes["Connect your sheet or message here"][0]["data"]["main"][0]
            assert len(results) == 1
            row = results[0]["json"]
            assert row["home_book"] == "north" and row["home_price"] == 110
            assert row["books_compared"] == 1 and row["away_price"] == -120
            print("Offline hourly workflow kept the one book with a valid time.")
            continue
        output = nodes["Coverage preflight summary"][0]["data"]["main"][0][0]["json"]
        report = json.loads(output["report_json"])
        assert report["mode"] == "synthetic"
        assert report["assessment"] == "observed_priced_selection"
        assert report["counts"]["priced_outcomes"] == 2
        assert report["counts"]["market_timestamp_missing"] == 1
        print(f"{workflow_id} returned two fictional outcomes and made zero HTTP node calls.")


if __name__ == "__main__":
    main()
