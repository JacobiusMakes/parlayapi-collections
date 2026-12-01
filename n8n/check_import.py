"""Import and run the two unchanged fictional branches in an isolated n8n CLI."""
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
    workflows = []
    for workflow_id, filename in FILES.items():
        workflow = json.loads((ROOT / filename).read_bytes())
        assert not workflow["active"] and not workflow["pinData"]
        assert all("credentials" not in node for node in workflow["nodes"])
        workflow["id"] = workflow_id
        workflows.append(workflow)

    script = """
set -eu
n8n import:workflow --input=/fixtures/imports.json
for workflow in TestFictional TestPrivate; do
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
    assert len(cases) == len(FILES)
    for case, expected_id in zip(cases, FILES):
        workflow_id = case.splitlines()[0]
        assert workflow_id == expected_id
        start = case.index("\n{\n") + 1
        execution, _ = json.JSONDecoder().raw_decode(case[start:])
        assert execution["finished"] and execution["status"] == "success"
        nodes = execution["data"]["resultData"]["runData"]
        assert "Own-key odds request" not in nodes
        output = nodes["Coverage preflight summary"][0]["data"]["main"][0][0]["json"]
        report = json.loads(output["report_json"])
        assert report["mode"] == "synthetic"
        assert report["assessment"] == "observed_priced_selection"
        assert report["counts"]["priced_outcomes"] == 2
        assert report["counts"]["market_timestamp_missing"] == 1
        print(f"{workflow_id} returned two fictional outcomes and made zero HTTP node calls.")


if __name__ == "__main__":
    main()
