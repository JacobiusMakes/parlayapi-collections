# Check an odds response in n8n

Find the priced outcomes for one sport, bookmaker and market. The first workflow uses a fictional baseball game and needs no account.

1. Download the [fictional workflow JSON](https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/main/n8n/parlayapi-coverage-preflight.json).
2. In a private n8n workflow editor, choose **Import from File**, select the download, then choose **Execute workflow**.
3. Open **Coverage preflight summary** and inspect `report_json`. The example returns two priced outcomes and one missing market timestamp. The reported three credits come from a fictional header. Running this workflow makes zero HTTP requests.

An empty array gives `empty_response`. An HTTP error gives `http_error`. The summary describes the rows in that response. Its timestamp counts measure field presence. Source freshness, complete coverage and data-use rights require separate evidence.

## Check one response with your own account

[Download the private workflow](https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/main/n8n/parlayapi-coverage-preflight-own-key.json) and import it separately. Leave it unpublished and run it manually. Its initial mode uses the fictional response.

1. On **Own-key odds request**, select a private **Header Auth** credential. Set the credential’s header name to `X-API-Key` and its value to your key. Store the key in the credential manager. [Account setup](https://parlay-api.com/signup?utm_source=github&utm_medium=repository&utm_campaign=parlayapi-collections&utm_content=n8n_preflight)
2. On **Configure and confirm**, choose one sport key, one bookmaker key and one of `h2h`, `spreads` or `totals`. Check that the account covers your intended use and request budget. [Coverage](https://parlay-api.com/coverage) · [Request limits](https://parlay-api.com/limits)
3. When ready to use credits, set `mode` to `own_key` and `confirmation` to `RUN ONE CREDIT-USING REQUEST`. Execute once. The HTTP node issues one GET with decimal odds, one bookmaker and one market. A network failure may stop the node before the summary runs.
4. Read the assessment and any returned credit headers. Restore `synthetic` mode and clear the confirmation. Keep the workflow and execution results private. An export from your own instance may include credential references.

## Tested behavior

Both exports ran in the n8n 2.49.9 Server CLI with outbound networking disabled. A separate credential test routed the HTTP node to a local fixture, which received one GET with the expected filters and a fictional header value. It returned an empty array. The workflow reported an empty response and read the fixture’s credit headers. The test used zero account credits.

The exports disable saved manual executions and saved success and error data in their workflow settings. Your instance, editor, and infrastructure can still retain results. [n8n import instructions](https://docs.n8n.io/workflows/export-import/) · [Header Auth credentials](https://docs.n8n.io/integrations/builtin/credentials/httprequest/)

## Odds to your own sheet or message, every hour

[Download the inactive n8n workflow](https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/main/n8n/odds-to-sheet-or-message-hourly.json). One request reads the US NBA moneyline board. Each qualifying game gets a row with the best returned price for each team, the books, their reported timestamps and a `message` field. The last step sends nothing.

### What counts as a usable price?

Suppose three books have the Owls at +210, +180 and +110. The first book has no timestamp, the second has a timestamp ten minutes in the future and the third reports a time one second ago. Only **+110** qualifies. You can [run that fixture](check_import.py) from the repository root with Node.js, Python 3 and Docker using `python3 n8n/check_import.py`. It runs a local copy with the network request replaced, without your key.

The workflow requires a future scheduled start, both teams and an American price for each side. It compares the bookmaker’s `last_update` with the workflow clock, accepting times from zero to 15 minutes old. A missing or invalid time excludes that book. The cutoff applies when the workflow runs. It cannot tell you when the price last moved or whether the book will still accept it. A run can spend a credit even if no row qualifies.

### Choose your refresh interval

Budget one credit for each fresh request with the supplied filters, regardless of the number of games. For 30 days around the clock, assuming no other usage:

- **Hourly** uses 720 credits. [Free includes 1,000 monthly credits](https://parlay-api.com/signup?utm_source=github&utm_medium=n8n&utm_campaign=nba_hourly_board&utm_content=hourly).
- **Every 15 minutes** uses 2,880 credits. [Starter includes 20,000 for $5/month](https://parlay-api.com/signup?tier=starter&billing_interval=month&utm_source=github&utm_medium=n8n&utm_campaign=nba_hourly_board&utm_content=quarter_hour).

For 31 days, allow 744 or 2,976 credits respectively. Include manual runs and retries when you [check your existing plan](https://parlay-api.com/dashboard/billing) or [price another schedule](https://parlay-api.com/cost).

1. In n8n choose **Import from File** and select the download. Leave the workflow inactive.
2. On **Get NBA moneylines**, create a private **Header Auth** credential. Set the header name to `X-API-Key` and the value to your key. Keep it out of the workflow JSON.
3. Choose **Execute workflow** once. Budget one credit. Check the game, book times and prices before connecting your own private sheet or message node.
4. Keep the hourly schedule or replace the existing trigger rule with one 15-minute rule. Publish only when you want scheduled requests. When updating a previous import, disable the old schedule first to avoid double billing.

To compare selected books, set `BOOKS` in the code step. This filters locally and leaves the request cost unchanged. Exchange and prediction market prices are before fees. Check the current terms for public display in the [data agreement](https://parlay-api.com/terms). For private use. 21+.
