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

[Workflow JSON](https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/main/n8n/odds-to-sheet-or-message-hourly.json). You get one row per NBA game that has not started: the best moneyline for each side, the book, when that book was last read and a ready `message` line. The last step does nothing until you connect your own sheet, email or chat node.

Cost: 1 credit per run. At one run an hour that is 24 a day, 720 in 30 days and 744 in 31, inside the free 1,000 credits a month if nothing else uses the key. Manual test runs cost 1 each.

1. In n8n choose **Import from File** and select the download.
2. On **Get NBA moneylines**, create a **Header Auth** credential with name `X-API-Key` and your key as the value. [Free key](https://parlay-api.com/signup), no card.
3. Choose **Execute workflow**, check the rows, add your own last node, then publish (activate) the workflow.

For another sport change `basketball_nba` in the URL. To compare only your books, fill `BOOKS` in the code step. Exchange and prediction market prices are before their fees. Check a price at the book before using it.

For your own use; public display of odds needs a separate agreement ([Terms](https://parlay-api.com/terms)). Not betting advice. 21+.
