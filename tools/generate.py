#!/usr/bin/env python3
"""Generate the Bruno, Postman, Insomnia, and HTTPie collections from one request catalog.

Run from the repo root:  python3 tools/generate.py
Outputs:
  bruno/parlayapi/...                          (git-native Bruno collection)
  postman/ParlayAPI.postman_collection.json    (Postman collection v2.1)
  insomnia/ParlayAPI.insomnia_collection.json  (Insomnia v4 export)
  httpie/keyless.sh                            (HTTPie CLI commands)
"""
import json
import os
import re
from datetime import datetime, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://parlay-api.com"
SIGNUP = "Get a free API key (1,000 credits a month, no card): https://parlay-api.com/signup"

DESCRIPTION = (
    "Explore ParlayAPI sports odds, player props and historical coverage. Start with a fictional "
    "sandbox response. For a real integration, check a specific sport, bookmaker and market. "
    "The /v4 compatibility routes can differ in identifiers, response fields and request costs. "
    "Docs: https://parlay-api.com/docs"
)

PROPS_HELP = (
    "Check x-result-has-more and x-next-offset before requesting "
    "another page. An empty list only describes this response. Check x-result-truncated, x-result-degraded "
    "and any stale warning before comparing offers. "
    "One billed page per check at 3 credits, 10 checks a day for 30 days: 900 credits (Free). "
    "At 144 checks a day: 12,960 credits (Starter). Two billed pages each time: 25,920 credits (Pro). "
    "Allow for retries and other requests. Estimate your schedule: https://parlay-api.com/player-props-api#props-budget"
)

# Report only this response. Never persist a header, read the key, or follow a page.
BALANCE_HELP = (
    "An empty result can still cost credits. Check x-requests-last when available. "
    "For payment_failed or HTTP 402 check Billing first. If HTTP 403 says OUT_OF_USAGE_CREDITS or CREDIT_LIMIT_REACHED, stop and run Account usage (keyed) "
    "privately. A positive balance can be too small for the next request. Check credits_reset_at if provided. "
    "For HTTP 429, follow Retry-After instead."
)

FAILURE_CHECK = """if (pm.response.code !== 200) {
    const status = pm.response.code;
    let body;
    try { body = pm.response.json(); } catch (_) { /* e.g. HTML from a proxy */ }
    const detail = body && (body.detail || body);
    const code = detail && detail.error;
    let help = "Inspect the response privately.";
    if (status === 429) {
        help = "Rate limit. Wait for Retry-After before retrying.";
    } else if (status === 401) {
        help = "Check the key in your private environment.";
    } else if (status === 402 || (status === 403 && body && (body.payment_failed === true || detail.payment_failed === true
            || code === "BILLING_PAST_DUE_SUSPENDED" || code === "BILLING_PAST_DUE_SOFT_CAP"))) {
        help = "Check payment status privately at https://parlay-api.com/dashboard/billing";
    } else if (status === 403 && (code === "OUT_OF_USAGE_CREDITS" || code === "CREDIT_LIMIT_REACHED")) {
        help = "Insufficient credits for this call. Check Account usage (keyed) privately.";
    }
    pm.test("HTTP " + status + ": " + help, function () {
        pm.response.to.have.status(200);
    });
}"""

ACCOUNT_CHECK = FAILURE_CHECK.replace(
    "Account usage (keyed)", "https://parlay-api.com/dashboard"
) + """ else {
    let account;
    try { account = pm.response.json(); } catch (_) { /* unknown balance */ }
    const left = account && account.credits_remaining;
    if (!account || account.error || !Number.isSafeInteger(left) || left < 0) {
        pm.test("Balance unknown", function () { throw new Error("Check account response format"); });
    } else {
        const billing = " See period_end or review https://parlay-api.com/dashboard/billing";
        const label = left === 0 ? "Zero credits remaining." + billing
            : left < 3 ? "Budget for NFL odds, short of 3 credits for a props page." + billing
            : left < 10 ? "Budget for one props page, short of 10 credits for NFL arbitrage." + billing
            : "Budget for any single example at its listed cost. Access can vary.";
        pm.test(label, function () { pm.response.to.have.status(200); });
    }
}"""

PROPS_CHECK = FAILURE_CHECK + """ else {
    const rows = pm.response.json();
    if (!Array.isArray(rows)) {
        pm.test("Props: expected a list", function () { throw new Error("Check response format"); });
    } else {
        const read = name => pm.response.headers.get(name);
        const debit = read("x-requests-last");
        const cost = /^(0|3)$/.test(debit) ? debit + " credits" : "cost unknown";
        const more = read("x-result-has-more");
        const next = more === "true" ? "more pages" : more === "false" ? "no next page" : "pagination unknown";
        const limited = read("x-result-truncated") === "true" || read("x-result-degraded")
            || read("x-parlay-stale-age-seconds");
        const label = rows.length + (rows.length === 1 ? " row" : " rows")
            + " on this page, " + cost + ", " + next + (limited ? ", limited or stale" : "");
        pm.test(label, function () { pm.expect(rows).to.be.an("array"); });
    }
}"""

def request_help(req, client):
    if req.get("postman_test") != PROPS_CHECK:
        return req["docs"]
    base = "https://parlay-api.com/player-props-api"
    sport = "nba" if "basketball_nba" in req["path"] else "nfl"
    tag = f"?utm_source={client}&utm_medium=collection&utm_campaign=props_page_{client}&utm_content={sport}"
    return req["docs"].replace(base + "#props-budget", base + tag + "#props-budget")


# folder key -> (display name, bruno path relative to collection root)
FOLDERS = {
    "sandbox": ("Keyless: Sandbox", "keyless/sandbox"),
    "live": ("Keyless: Live scoreboard", "keyless/live"),
    "calc": ("Keyless: Calculators", "keyless/calculators"),
    "meta": ("Keyless: Meta and discovery", "keyless/meta"),
    "pm": ("Keyless: Prediction markets", "keyless/prediction-markets"),
    "keyed": ("Keyed: real data with your API key", "keyed"),
    "mcp": ("Remote MCP", "mcp"),
}

MCP_INIT_BODY = {
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
        "protocolVersion": "2025-06-18",
        "capabilities": {},
        "clientInfo": {"name": "parlayapi-collections", "version": "1.0.0"},
    },
}
MCP_TOOLS_BODY = {"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}

MCP_DOCS = (
    "Connect an MCP client to https://parlay-api.com/mcp/http using Streamable HTTP. "
    "The hosted service exposes tools/list without a key. Tool discovery and execution "
    "have different access requirements. Try parlayapi_live_sports for a keyless board check. "
    "Supply a private Authorization: Bearer header in your client for operations requiring a key. "
    "A conforming MCP client negotiates the protocol version and sends notifications/initialized. "
    "Setup: https://github.com/JacobiusMakes/parlay-api-mcp#first-connection"
)

# Each request: folder, name, method, path, query (list of [k, v]), headers, body(dict|None), docs, assert200
CATALOG = [
    # ---- Keyless: sandbox ----
    dict(folder="sandbox", name="List sandbox sports", method="GET", path="/v1/sandbox/sports", query=[],
         docs="Keyless and free. Lists the sport keys available in the sandbox. The sandbox generates fictional responses so you can check the shape before signing up."),
    dict(folder="sandbox", name="Sandbox NFL odds (h2h, spreads, totals)", method="GET",
         path="/v1/sandbox/sports/americanfootball_nfl/odds",
         query=[["regions", "us"], ["markets", "h2h,spreads,totals"], ["oddsFormat", "american"]],
         docs="Read fictional NFL prices. Inspect the event, bookmaker, market and outcomes before working with your own account."),
    dict(folder="sandbox", name="Sandbox NFL player props", method="GET",
         path="/v1/sandbox/sports/americanfootball_nfl/props", query=[],
         docs="Practice with labeled NFL example rows. An empty array contains no usable observation.",
         bruno_tests="""  test("Rows belong to the NFL sandbox sample", function () {
    const body = res.getBody();
    expect(body).to.be.an("array");
    for (const row of body) {
      expect(row.sport_key).to.equal("americanfootball_nfl");
      expect(row.is_sandbox).to.equal(true);
    }
  });"""),
    dict(folder="sandbox", name="Sandbox NFL arbitrage", method="GET",
         path="/v1/sandbox/sports/americanfootball_nfl/arbitrage", query=[],
         docs="Keyless and free. Cross-book arbitrage finder response shape with fictional sandbox data."),
    dict(folder="sandbox", name="Sandbox NFL events", method="GET",
         path="/v1/sandbox/sports/americanfootball_nfl/events", query=[],
         docs="Keyless and free. Upcoming events list with fictional sandbox data."),
    dict(folder="sandbox", name="Sandbox NFL scores", method="GET",
         path="/v1/sandbox/sports/americanfootball_nfl/scores", query=[],
         docs="Keyless and free. Scores response shape with fictional sandbox data."),
    # ---- Keyless: live ----
    dict(folder="live", name="Live: sports on the board", method="GET", path="/live/api/sports", query=[],
         docs="Keyless and free. Sports that currently have live or upcoming games on the public live scoreboard."),
    dict(folder="live", name="Live: search events", method="GET", path="/live/api/search",
         query=[["q", "lakers"]],
         docs="Keyless and free. Search live and upcoming events by team or league name."),
    dict(folder="live", name="Live: command center", method="GET", path="/live/api/command_center",
         query=[["limit", "5"]],
         docs="Keyless and free. One call that returns the most watchable games right now with live state and odds movement."),
    # ---- Keyless: calculators ----
    dict(folder="calc", name="Kelly stake calculator", method="GET", path="/v1/calc/kelly",
         query=[["bankroll", "1000"], ["odds", "120"], ["win_prob", "0.55"], ["fraction", "0.25"]],
         docs="Keyless and free. Kelly criterion stake sizing. odds accepts American (120, -110) or decimal (2.20). fraction=0.25 is quarter Kelly."),
    dict(folder="calc", name="Edge calculator", method="GET", path="/v1/calc/edge",
         query=[["odds", "-110"], ["true_prob", "0.55"]],
         docs="Keyless and free. Expected value of a bet given your estimated true win probability. Alternative mode: pass sharp_over_odds and sharp_under_odds instead of true_prob to devig a sharp book's two-sided price."),
    dict(folder="calc", name="Hedge calculator", method="GET", path="/v1/calc/hedge",
         query=[["original_stake", "100"], ["original_odds", "250"], ["hedge_odds", "-140"]],
         docs="Keyless and free. How much to stake on the other side to lock in equal profit (target=equal_profit) or guarantee break-even (target=break_even)."),
    dict(folder="calc", name="Free bet conversion calculator", method="GET", path="/v1/calc/free-bet",
         query=[["free_bet_usd", "50"], ["bet_odds", "300"], ["hedge_odds", "-320"]],
         docs="Keyless and free. Optimal hedge for converting a free bet or bonus bet into withdrawable cash, with the conversion rate."),
    # ---- Keyless: meta ----
    dict(folder="meta", name="Credit costs per endpoint", method="GET", path="/v1/meta/credit-costs", query=[],
         docs="Keyless and free. Review route costs, including variable pricing by market and region. Check x-requests-last when present for the reported charge."),
    dict(folder="meta", name="API info and discovery", method="GET", path="/v1/meta/api-info", query=[],
         docs="Keyless and free. Machine-readable overview: base URLs, auth options, SDK links, docs links."),
    # ---- Keyless: prediction markets ----
    dict(folder="pm", name="Search prediction markets", method="GET", path="/v1/prediction-markets/search",
         query=[["q", "nfl"], ["limit", "5"]],
         docs="Keyless and free. Search event markets across Kalshi, Polymarket, and Novig by keyword. Add sources=kalshi to filter, min_volume to cut thin markets."),
    # ---- Keyed ----
    dict(folder="keyed", name="List sports (keyed)", method="GET", path="/v1/sports", query=[],
         headers=[["X-API-Key", "{{apiKey}}"]],
         docs="0 credits. Lists all live sport keys. " + SIGNUP),
    dict(folder="keyed", name="NFL odds (keyed)", method="GET", path="/v1/sports/americanfootball_nfl/odds",
         query=[["regions", "us"], ["markets", "h2h"]],
         headers=[["X-API-Key", "{{apiKey}}"]],
         docs="Budget 1 credit. Read US head-to-head odds for the NFL. Bookmaker availability varies by fixture, filters and plan. Other markets and regions cost more, see /v1/meta/credit-costs. " + BALANCE_HELP,
         postman_test=FAILURE_CHECK),
    dict(folder="keyed", name="NFL player props (keyed)", method="GET",
         path="/v1/sports/americanfootball_nfl/props", query=[],
         headers=[["X-API-Key", "{{apiKey}}"]],
         docs="Budget 3 credits per page with a Free or paid key. Use the keyless NFL sandbox request to practice. " + PROPS_HELP + " " + BALANCE_HELP,
         postman_test=PROPS_CHECK),
    dict(folder="keyed", name="NFL arbitrage (keyed)", method="GET",
         path="/v1/sports/americanfootball_nfl/arbitrage", query=[],
         headers=[["X-API-Key", "{{apiKey}}"]],
         docs="Budget 10 credits. Read available pre-match arbitrage opportunities. An empty list describes this response only. " + BALANCE_HELP,
         postman_test=FAILURE_CHECK),
    dict(folder="keyed", name="Account usage (keyed)", method="GET", path="/v1/account", query=[],
         headers=[["X-API-Key", "{{apiKey}}"]],
         docs="0 credits. Run this request by itself. Keep the response private, including your email and key fingerprint. "
              "Compare credits_remaining with one default request: NFL odds 1, one props page 3, NFL arbitrage 10. "
              "With 999 of 1,000 credits used and no grants, another props page exceeds your budget. "
              "See period_end for the UTC reset. For more capacity review https://parlay-api.com/dashboard/billing",
         postman_test=ACCOUNT_CHECK),
    dict(folder="keyed", name="the-odds-api compat: /v4/sports (keyed)", method="GET", path="/v4/sports",
         query=[],
         headers=[["X-API-Key", "{{apiKey}}"]],
         docs="Read the /v4 sports catalogue with your key in the X-API-Key header, so it stays out of the address. Compare the sport and event identifiers, response fields and credit costs your application relies on before migrating."),
    dict(folder="keyed", name="NBA player points across sportsbook and DFS sources (keyed)",
         method="GET", path="/v1/sports/basketball_nba/props",
         query=[["markets", "player_points"], ["bookmakers", "draftkings,prizepicks,underdog"],
                ["dfsOdds", "midpoint"], ["limit", "25"]],
         headers=[["X-API-Key", "{{apiKey}}"]], bruno_slug="nba-player-points-dfs-keyed",
         insomnia_id="req_nba_player_points_dfs",
         docs='Optional request. Budget 3 credits per page with a Free or paid key. Compare matching events, players, market periods and lines. For legacy flat-payout DFS rows, midpoint prices are normalized comparison values. A source can be absent and a 25-row page can be incomplete. ' + PROPS_HELP + " " + BALANCE_HELP,
         postman_test=PROPS_CHECK),
    # ---- MCP ----
    dict(folder="mcp", name="MCP: initialize", method="POST", path="/mcp/http", query=[],
         headers=[["Content-Type", "application/json"], ["Accept", "application/json, text/event-stream"]],
         body=MCP_INIT_BODY, docs=MCP_DOCS,
         postman_test="""pm.test("The hosted MCP server negotiated a version", function () {
    pm.response.to.have.status(200);
    const rpc = pm.response.json();
    pm.expect(rpc.id).to.equal(1);
    pm.expect(rpc.result.serverInfo.name).to.equal("parlayapi");
    pm.expect(rpc.result.protocolVersion).to.be.a("string").and.not.empty;
});"""),
    dict(folder="mcp", name="MCP: list tools", method="POST", path="/mcp/http", query=[],
         headers=[["Content-Type", "application/json"], ["Accept", "application/json, text/event-stream"]],
         body=MCP_TOOLS_BODY, docs=MCP_DOCS,
         postman_test="""pm.test("Tool discovery includes the keyless board check", function () {
    pm.response.to.have.status(200);
    const rpc = pm.response.json();
    pm.expect(rpc.id).to.equal(2);
    pm.expect(rpc.result.tools.map(tool => tool.name)).to.include("parlayapi_live_sports");
});"""),
]


def slug(name):
    s = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    return s


def qs(query):
    if not query:
        return ""
    return "?" + "&".join(f"{k}={v}" for k, v in query)


# ---------------- Bruno ----------------

def write_bruno():
    broot = os.path.join(ROOT, "bruno", "parlayapi")
    os.makedirs(os.path.join(broot, "environments"), exist_ok=True)
    with open(os.path.join(broot, "bruno.json"), "w") as f:
        json.dump({"version": "1", "name": "parlayapi", "type": "collection",
                   "ignore": ["node_modules", ".git"]}, f, indent=2)
        f.write("\n")
    with open(os.path.join(broot, "environments", "Default.bru"), "w") as f:
        f.write("vars {\n  baseUrl: https://parlay-api.com\n  apiKey: YOUR_API_KEY\n}\n")

    seq_by_folder = {}
    for req in CATALOG:
        _, rel = FOLDERS[req["folder"]]
        d = os.path.join(broot, rel)
        os.makedirs(d, exist_ok=True)
        seq = seq_by_folder.get(rel, 0) + 1
        seq_by_folder[rel] = seq
        lines = []
        lines.append("meta {")
        lines.append(f"  name: {req['name']}")
        lines.append("  type: http")
        lines.append(f"  seq: {seq}")
        lines.append("}")
        lines.append("")
        verb = req["method"].lower()
        body_kind = "json" if req.get("body") else "none"
        lines.append(f"{verb} {{")
        lines.append(f"  url: {{{{baseUrl}}}}{req['path']}{qs(req.get('query', []))}")
        lines.append(f"  body: {body_kind}")
        lines.append("  auth: none")
        lines.append("}")
        lines.append("")
        if req.get("headers"):
            lines.append("headers {")
            for k, v in req["headers"]:
                lines.append(f"  {k}: {v}")
            lines.append("}")
            lines.append("")
        if req.get("body"):
            body_text = json.dumps(req["body"], indent=2)
            lines.append("body:json {")
            for bl in body_text.splitlines():
                lines.append(f"  {bl}")
            lines.append("}")
            lines.append("")
        if req.get("assert200", True):
            lines.append("assert {")
            lines.append("  res.status: eq 200")
            lines.append("}")
            lines.append("")
        if req.get("bruno_tests"):
            lines.extend(["tests {", req["bruno_tests"], "}", ""])
        lines.append("docs {")
        lines.append("  " + request_help(req, "bruno"))
        lines.append("}")
        lines.append("")
        with open(os.path.join(d, req.get("bruno_slug", slug(req["name"])) + ".bru"), "w") as f:
            f.write("\n".join(lines))


# ---------------- Postman v2.1 ----------------

def postman_request(req):
    query = [{"key": k, "value": v, "description": ""} for k, v in req.get("query", [])]
    raw = "{{baseUrl}}" + req["path"] + qs(req.get("query", []))
    r = {
        "name": req["name"],
        "request": {
            "method": req["method"],
            "header": [{"key": k, "value": v} for k, v in req.get("headers", [])],
            "url": {
                "raw": raw,
                "host": ["{{baseUrl}}"],
                "path": [p for p in req["path"].split("/") if p],
                "query": query,
            },
            "description": request_help(req, "postman"),
        },
        "response": [],
    }
    if req.get("body"):
        r["request"]["body"] = {
            "mode": "raw",
            "raw": json.dumps(req["body"], indent=2),
            "options": {"raw": {"language": "json"}},
        }
    if req.get("postman_test"):
        r["event"] = [{"listen": "test", "script": {
            "type": "text/javascript", "exec": req["postman_test"].splitlines(),
        }}]
    return r


def write_postman():
    items = []
    for fkey, (display, _) in FOLDERS.items():
        reqs = [postman_request(r) for r in CATALOG if r["folder"] == fkey]
        items.append({"name": display, "item": reqs})
    coll = {
        "info": {
            "name": "ParlayAPI (curated)",
            "description": DESCRIPTION + "\n\nKeyless folders run with no API key at all. "
                           "For the keyed folder, set apiKey privately in a local environment. Keep it out of shared exports. " + SIGNUP,
            "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json",
        },
        "item": items,
        "variable": [
            {"key": "baseUrl", "value": BASE, "type": "string"},
            {"key": "apiKey", "value": "", "type": "string",
             "description": SIGNUP},
        ],
    }
    os.makedirs(os.path.join(ROOT, "postman"), exist_ok=True)
    with open(os.path.join(ROOT, "postman", "ParlayAPI.postman_collection.json"), "w") as f:
        json.dump(coll, f, indent=2)
        f.write("\n")


# ---------------- Insomnia v4 ----------------

def write_insomnia():
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.000Z")
    resources = [
        {"_id": "wrk_parlayapi", "_type": "workspace", "name": "ParlayAPI (curated)",
         "description": DESCRIPTION, "scope": "collection"},
        {"_id": "env_parlayapi_base", "_type": "environment", "parentId": "wrk_parlayapi",
         "name": "Base Environment",
         "data": {"baseUrl": BASE, "apiKey": "YOUR_API_KEY"}},
    ]
    for i, (fkey, (display, _)) in enumerate(FOLDERS.items(), start=1):
        fid = f"fld_parlayapi_{fkey}"
        resources.append({"_id": fid, "_type": "request_group", "parentId": "wrk_parlayapi",
                          "name": display, "metaSortKey": i * 100})
        for j, req in enumerate([r for r in CATALOG if r["folder"] == fkey], start=1):
            rid = req.get("insomnia_id", f"req_{fkey}_{j}")
            res = {
                "_id": rid,
                "_type": "request",
                "parentId": fid,
                "name": req["name"],
                "description": request_help(req, "insomnia"),
                "method": req["method"],
                "url": "{{ _.baseUrl }}" + req["path"],
                "parameters": [{"name": k, "value": v.replace("{{apiKey}}", "{{ _.apiKey }}")}
                               for k, v in req.get("query", [])],
                "headers": [{"name": k, "value": v.replace("{{apiKey}}", "{{ _.apiKey }}")}
                            for k, v in req.get("headers", [])],
                "metaSortKey": j * 100,
            }
            if req.get("body"):
                res["body"] = {"mimeType": "application/json",
                               "text": json.dumps(req["body"], indent=2)}
            resources.append(res)
    export = {
        "_type": "export",
        "__export_format": 4,
        "__export_date": now,
        "__export_source": "parlayapi-collections",
        "resources": resources,
    }
    os.makedirs(os.path.join(ROOT, "insomnia"), exist_ok=True)
    with open(os.path.join(ROOT, "insomnia", "ParlayAPI.insomnia_collection.json"), "w") as f:
        json.dump(export, f, indent=2)
        f.write("\n")


# ---------------- HTTPie ----------------

def httpie_get(request):
    parts = ["http --ignore-stdin --ignore-netrc --check-status --timeout=15 GET", BASE + request["path"]]
    parts.extend(f"{key}=={value}" for key, value in request.get("query", []))
    return " ".join(parts)


def write_httpie():
    first = next(req for req in CATALOG if req["path"] == "/v1/sandbox/sports/americanfootball_nfl/scores")
    lines = [
        "#!/bin/sh",
        "# One fictional NFL scoreboard: sh httpie/keyless.sh --first",
        "# Full keyless collection: sh httpie/keyless.sh --all (also the default).",
        "set +x",
        "set -e",
        'if [ "$#" -gt 1 ]; then',
        '    echo "Usage: sh httpie/keyless.sh [--first|--all]" >&2',
        "    exit 2",
        "fi",
        'case "${1-}" in',
        "    --first) exec " + httpie_get(first) + " ;;",
        '    ""|--all) ;;',
        '    *) echo "Usage: sh httpie/keyless.sh [--first|--all]" >&2; exit 2 ;;',
        "esac",
        "",
    ]
    for req in CATALOG:
        if req["folder"] in ("keyed", "mcp"):
            continue
        lines.extend(["# " + req["name"], httpie_get(req), ""])
    lines += [
        "# ---- Keyed examples (uncomment and export PARLAYAPI_KEY first) ----",
        "# " + SIGNUP,
        '# http GET https://parlay-api.com/v1/sports "X-API-Key:$PARLAYAPI_KEY"',
        '# http GET https://parlay-api.com/v1/sports/americanfootball_nfl/odds regions==us markets==h2h "X-API-Key:$PARLAYAPI_KEY"',
        '# http GET https://parlay-api.com/v1/sports/americanfootball_nfl/props "X-API-Key:$PARLAYAPI_KEY"',
        '# http GET https://parlay-api.com/v1/account "X-API-Key:$PARLAYAPI_KEY"',
        "",
        "# ---- Remote MCP endpoint (streamable HTTP) ----",
        "# Start a hosted MCP negotiation. The full client setup is in the collection README.",
        "# http POST https://parlay-api.com/mcp/http 'Accept:application/json, text/event-stream' "
        "jsonrpc=2.0 id:=1 method=initialize "
        """'params:={"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"httpie","version":"1"}}'""",
        "",
    ]
    os.makedirs(os.path.join(ROOT, "httpie"), exist_ok=True)
    p = os.path.join(ROOT, "httpie", "keyless.sh")
    with open(p, "w") as f:
        f.write("\n".join(lines))
    os.chmod(p, 0o755)


if __name__ == "__main__":
    write_bruno()
    write_postman()
    write_insomnia()
    write_httpie()
    print("generated: bruno/, postman/, insomnia/, httpie/")
