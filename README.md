# ParlayAPI request collections

**ParlayAPI account:** Free 1,000 credits a month, no card. Starter is $5 a month for 20,000 credits ([all plans](https://parlay-api.com/pricing)).

Explore sports odds, inspect a player prop or rehearse a request against fictional NFL fixtures. The sandbox works without a key.

## First result in one command

No key and nothing to import. In a macOS or Linux shell with Python 3, this prints the start of a fictional NFL odds response from the sandbox (on any system you can instead [open the same response in a browser](https://parlay-api.com/v1/sandbox/sports/americanfootball_nfl/odds)):

```sh
curl -s https://parlay-api.com/v1/sandbox/sports/americanfootball_nfl/odds | python3 -m json.tool | head -40
```

To do the same in an API client, go to [Read your first response](#read-your-first-response).

## Examples

[Is a game date in the sportsbook archive?](https://jacobiusmakes.github.io/parlayapi-collections/archive-check/) Test one date against the reported range for DraftKings, FanDuel, BetMGM or Caesars. The free browser form estimates which plan reaches that date and the cost in credits of a daily US moneyline backtest. Compatible browser assistants can use the read-only WebMCP tool `check_sportsbook_archive`. A date inside the bounds still needs a priced sample.

[Keep both baseball games in your CSV import](https://jacobiusmakes.github.io/parlayapi-collections/baseball-doubleheader/) · Reproduce the missing win in a doubleheader and fix it with Python or a spreadsheet.

[Did the revised NFL model improve?](https://jacobiusmakes.github.io/parlayapi-collections/compare-nfl-projections/) The average miss appears to drop from 12 yards to 5.5 in five fictional games. Match the games in your browser or [run the same test in Python](docs/compare-nfl-projections/compare_yards.py).

[Grade NFL receiving yards projections](https://jacobiusmakes.github.io/parlayapi-collections/nfl-forecast-replay/) · Paste a saved week of forecasts and results. Compare rising and falling game totals when you have two observations.

[Check NFL player prop links in Python](https://jacobiusmakes.github.io/parlayapi-collections/nfl-odds-api/#prop-links) · Compare each side’s selection ID with its URL in a fictional example, then [estimate passing yards requests](https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#nfl-props).

[Run a 12-game NFL board in JavaScript](https://jacobiusmakes.github.io/parlayapi-collections/nfl-odds-api/#board-check) · Test a missing game and a duplicate ID using fictional data. [Reuse the lookup function](docs/nfl-odds-api/one-board.mjs) with a single server-side league request.

[NFL odds API example](https://jacobiusmakes.github.io/parlayapi-collections/nfl-odds-api/) · [NHL odds API example](https://jacobiusmakes.github.io/parlayapi-collections/nhl-odds-api/). Check both teams at DraftKings and FanDuel, inspect each market timestamp and try the public sample without a key.

[Does BetRivers Canada list NHL puck lines?](https://jacobiusmakes.github.io/parlayapi-collections/nhl-odds-api/#canada) Check the source before using credits. [Vérifier le handicap de −1,5 en français](https://jacobiusmakes.github.io/parlayapi-collections/nhl-odds-api/#canada-fr).

[NBA odds without an API key](https://jacobiusmakes.github.io/parlayapi-collections/nba-odds-api/) · [한국어 가이드](https://jacobiusmakes.github.io/parlayapi-collections/nba-odds-api/ko/). Reproduce a five-game count and compare access requirements for ParlayAPI, The Odds API and SportsGameOdds.

[Did NBA odds move, or did the clock?](https://jacobiusmakes.github.io/parlayapi-collections/nba-odds-api/price-changes/) See how two pregame snapshots compared across 80 markets and test your own pair of public previews. No API key or installation needed.

[How far apart are the books?](https://jacobiusmakes.github.io/parlayapi-collections/consensus-odds/) Remove the margin from each pair of NBA prices and compare each book with the median of the others. Run the [JavaScript calculation](docs/consensus-odds/compare.js) offline or check the public preview in your browser.

[Which NBA games split the sportsbooks?](https://jacobiusmakes.github.io/parlayapi-collections/nba-splits/) Check a public sample in the browser or use the [xbar and SwiftBar plugin](docs/nba-splits/nba-splits.10m.js) on your Mac. The same file compares two-sided prices and market updates in both places. No key required.

**UK football** · [Count distinct books in a Premier League 1X2 check](https://jacobiusmakes.github.io/parlayapi-collections/soccer-draw/#uk). Replay a duplicate draw price, then price a Saturday schedule for six simultaneous fixtures.

**En español** · [Convierte las cuotas de la Premier League a decimales](https://jacobiusmakes.github.io/parlayapi-collections/es/cuotas-futbol/) y calcula el margen del 1X2 sin combinar casas.

**Em português** · [Confira qual plano alcança a data do seu jogo no Brasileirão](https://jacobiusmakes.github.io/parlayapi-collections/brasileirao/#readme). Veja por que duas consultas de 10 créditos podem exigir planos diferentes. A consulta de cobertura dispensa chave.

[Time the first NBA odds update in Python](https://jacobiusmakes.github.io/parlayapi-collections/odds-stream-timing/) · Run the fictional example offline. With Business or higher access you can test one SSE connection. Separate the starting board, heartbeats and the first update carrying a home moneyline. [See which price changes a 15-second check can miss](https://jacobiusmakes.github.io/parlayapi-collections/odds-stream-timing/#polling).

[Try four interactive sports odds examples](https://jacobiusmakes.github.io/parlayapi-collections/odds-lab/) · An opening and closing price can be identical even when a five-minute sample records 11 changes. Adjust the interval, compare spreads, score a forecast or explore a missing quote with fictional basketball data.

[Share a pending odds request in JavaScript](https://jacobiusmakes.github.io/parlayapi-collections/odds-request-audit/#share-board) and try three cases with a fictional NBA moneyline. A late reader makes a new request. A rate limit reaches every waiting reader without an automatic retry.

[Audit your own odds requests](https://jacobiusmakes.github.io/parlayapi-collections/odds-request-audit/) · Find out whether multiple readers asked for the same board at the same instant. Run the local [Python check](tools/odds_call_audit.py) with a redacted CSV and open only the six totals in your browser. The [per-app breakdown](https://jacobiusmakes.github.io/parlayapi-collections/odds-request-audit/#processes) shows how a bot and a model can spend the same number of credits while only one repeats a call. [Trace both calls to their CSV lines](https://jacobiusmakes.github.io/parlayapi-collections/odds-request-audit/#lines) with `--show-lines`.

[Compare monthly API costs](https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/) · Price a US odds feed on The Odds API and ParlayAPI. Adjust polling frequency, leagues and markets to see the first plan that fits each credit budget. [Compare a private quote and your switching cost](https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#switch-cost) to see the break-even month and first-year difference.

[What does a ninth Premier League matchday cost?](https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#schedule-v1/epl/1/2/9/1/h2h) · Change the number of two-hour windows and take the 1X2 schedule into the request builder. One US region, one league request each minute.

[Open a three-league schedule](https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#schedule-v1/nba/5/8/30/3/h2h-spreads-totals) · Check three markets every five minutes for eight hours a day. Use **Copy schedule link** to share your own numbers. The calculator recalculates the plan when someone opens the link. Your private quote, budget cap and switching costs stay out of the link.

[Check an NFL dashboard for duplicate requests](https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/#nfl-board) · Compare a league request inside a loop over 12 games with one request per refresh. Change the card count and cadence, then check which plan covers the shared board.

[The Odds API vs ParlayAPI](https://jacobiusmakes.github.io/parlayapi-collections/same-line/) · Try a five-point finish, then compare two saved NBA boards in your browser. See which spreads, totals and moneylines line up at the same book. [Run the offline Node check](docs/same-line/) to inspect the event IDs and market clocks.

[Run the NBA preview in your browser](https://jacobiusmakes.github.io/parlayapi-collections/). Select a sport, execute the GET and inspect both team prices from one bookmaker. You can also look up archive rows by sport and source.

[Compare two moneyline payouts](https://jacobiusmakes.github.io/parlayapi-collections/payout-card/) for any stake from $0.01 to $10,000. Try −110 against +105, download the example or share your own two prices.

[Compare DraftKings and FanDuel in one NBA request](https://jacobiusmakes.github.io/parlayapi-collections/two-books/) or choose [NFL](https://jacobiusmakes.github.io/parlayapi-collections/two-books/?league=nfl) or [NHL](https://jacobiusmakes.github.io/parlayapi-collections/two-books/?league=nhl). See what the same $100 would return if either team wins. Each total includes the $100. Expand a game to compare update times and the home team’s estimated win probability after removing each sportsbook’s margin. [Work through the 0.87 percentage point gap](https://jacobiusmakes.github.io/parlayapi-collections/two-books/#no-vig) in a fictional game. Missing books stay visible. Download the checker to inspect a saved response in Node.js.

Scanned a game card? Tap **Check for this game** for a new request. If the exact game is in the sample, it appears first, even when one of the two books has no price. The post can compare more books than this two-book check. A game missing from this sample may still be on the schedule. The game ID stays in your browser’s link fragment. Sharing the generic test link leaves the game ID out.

[Check FanDuel in one NBA response](https://jacobiusmakes.github.io/parlayapi-collections/fanduel-nba/). Compare both team prices from one market, then download the result and inspect it in Python. The worked example includes a missing book and a one-sided market. To run the same check in Postman, import the [FanDuel sample collection](https://jacobiusmakes.github.io/parlayapi-collections/fanduel-nba/fanduel.postman_collection.json).

[Check the game a PostgreSQL import can drop](https://jacobiusmakes.github.io/parlayapi-collections/postgres-books/). Run three fictional fixtures against two required books. The SQL keeps a row for each missing book.

## Planning an integration for a client?

[Run the agency trial and print a one-page brief](https://jacobiusmakes.github.io/parlayapi-collections/agency-trial/). Try a client dashboard, an exhausted budget and a missing source without credentials. The [runnable example](docs/agency-trial/trial.mjs) uses only fictional data. Review [section 4 of the API terms](https://parlay-api.com/terms) before using any real data on a client’s behalf.

## Did the sportsbook quote the whole slip?

Two legs at +100 each give an independent baseline of **4.00 decimal (+300)**. To reproduce it, choose **Import** in Postman, paste the [one-request calculator collection URL](https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/main/postman/sgp-baseline.postman_collection.json), and send the request. It uses two fictional leg prices and requires no key. The tests compare the returned decimal price and implied percentage with the product of the inputs.

A sportsbook can price those same-game selections differently. To document its offer, capture the book, the exact selections, the price it returned for that combination and the observation time. A link that opens a betslip establishes a destination. The price displayed for the complete slip is separate evidence. [Check a calculator result, a slip link and a recorded offer side by side](https://jacobiusmakes.github.io/parlayapi-collections/sgp-quote/). [Work through the correlation example in Python](https://github.com/JacobiusMakes/parlayapi-notebooks/blob/main/05-parlay-pricing.ipynb).

## Read your first response

1. In Postman, choose **Import** and paste the [single-request collection URL](https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/main/postman/first-response.postman_collection.json). You can also [open the sample JSON in a browser](https://parlay-api.com/v1/sandbox/sports/americanfootball_nfl/odds?regions=us&markets=h2h).
2. Send **Read a two-sided NFL moneyline**. In the first event, open a bookmaker and find the `h2h` market. Each outcome pairs a team with its American price.
3. Open **Test Results**. The checks verify the HTTP status, the sandbox event identity and a price for each team from the same bookmaker.

To run the same example from a terminal with Node.js and npm:

```sh
npx --yes newman@6.2.3 run https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/main/postman/first-response.postman_collection.json
```

For live data, [get a free API key](https://parlay-api.com/signup?utm_source=github&utm_medium=api_client&utm_campaign=postman_first_response&utm_content=readme) and open **NFL odds (keyed)** in the full collection below.

## Choose your client

| Tool | File | Import |
|---|---|---|
| WebSocket handling | [Python and Node.js replay](docs/stream-replay/) | [Try a 14-second basketball replay](https://jacobiusmakes.github.io/parlayapi-collections/stream-replay/). Change a quote expiry rule, handle a withdrawal and recover from a partial snapshot. |
| jq | [Soccer match JSON and filter](docs/soccer-draw/) | [Change one draw quote in your browser](https://jacobiusmakes.github.io/parlayapi-collections/soccer-draw/), then run the same filter locally. |
| Windows PowerShell | [Read NBA tip-offs in your time zone](powershell/) | Compare the UTC game date with your local evening, then read one public NBA preview. |
| Go | [Download the moneyline calculator for Windows, Mac or Linux](go/moneyline/README.md#compare-your-own-two-prices) | [Run the Go Playground](https://go.dev/play/p/7_tNLOjW4Nu) and see why +105 and −125 imply 104.34% combined |
| Hurl (CI) | [Fictional NFL contract](hurl/) | Run one request and write a JUnit test report |
| IDE HTTP clients | [Basketball research requests](http/basketball-research.http) | Send either request individually. [Read the fields and use the result](http/README.md). |
| n8n | [Coverage workflow](n8n/) | Import the fictional response and inspect two priced outcomes before connecting a private credential |
| Hoppscotch | [First-response collection](hoppscotch/first-response.json) | [Import the two requests and read the saved example](hoppscotch/README.md) |
| OpenAPI clients and GPT Actions | [Two public sports data operations](openapi/) | Import the schema URL and run a moneyline or historical coverage check without a key |
| Bruno | [`bruno/parlayapi/`](bruno/parlayapi/) | git-native, no account needed: clone and open |
| Postman | [`postman/ParlayAPI.postman_collection.json`](postman/ParlayAPI.postman_collection.json) | Collection v2.1 |
| Insomnia | [Open the NFL moneyline example](#insomnia) | Import one fictional game-odds request or the full repository collection |
| HTTPie CLI | [One fictional NFL scoreboard](#httpie) | Read team scores from one public GET. A 429 stops the script. |

Most of the collection needs **no API key at all**. Import it and press send.

## What is in the collection

**Keyless folders**

- **Sandbox**: sports list, NFL odds (h2h, spreads, totals), player props, arbitrage, events, scores. Labeled example data for rehearsing requests. The sandbox props answer and the default keyed props answer are both a flat list of rows.
- **Live scoreboard**: sports on the board, event search, and the command center feed behind [parlay-api.com/live](https://parlay-api.com/live).
- **Calculators**: Kelly stake sizing, edge/EV, hedging, and free bet conversion.
- **Meta and discovery**: per-endpoint credit costs and machine-readable API info.
- **Prediction markets**: keyword search across Kalshi, Polymarket, and Novig.

**Keyed folder** (uses a `{{apiKey}}` variable): list sports, real NFL odds, player props, arbitrage, account usage, and a the-odds-api `/v4` compatibility call. Get a free key (1,000 credits a month, no card) at [parlay-api.com/signup](https://parlay-api.com/signup).

**Remote MCP folder**. Inspect the `initialize` and `tools/list` examples at `https://parlay-api.com/mcp/http`. For a complete connection, use a Streamable HTTP client and ask it to call `parlayapi_live_sports`. Discovery works without a key. Each tool has its own access requirements. [Tested hosted and local setup](https://github.com/JacobiusMakes/parlay-api-mcp#first-connection)

[Check a player-props response](bruno/parlayapi/README.md). Rehearse with keyless NFL rows, then inspect a bounded NBA player-points request in your preferred client.

## Import instructions

### Bruno

[Fetch this collection in Bruno](https://fetch.usebruno.com/?url=https%3A%2F%2Fgithub.com%2FJacobiusMakes%2Fparlayapi-collections.git), then choose `bruno/parlayapi`. You can also clone the repository yourself.

```sh
git clone https://github.com/JacobiusMakes/parlayapi-collections.git
```

Then in the Bruno app: **Open Collection** and pick the `bruno/parlayapi` folder. Select the `Default` environment. For a keyed request, create a local environment with the same `baseUrl` and configure `apiKey` as a Bruno secret variable. [Bruno secret variables](https://docs.usebruno.com/secrets-management/secret-variables)

Or run the whole keyless set from the terminal without opening an app:

```sh
cd parlayapi-collections/bruno/parlayapi
npx @usebruno/cli run keyless -r --env Default
```

### Postman

**Import > files > `postman/ParlayAPI.postman_collection.json`**, or import by URL:

```
https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/main/postman/ParlayAPI.postman_collection.json
```

The keyless folders work immediately. For keyed requests, set the local value of `apiKey` under **Collection > Variables**. Keep the shared value empty.

The [collection on parlay-api.com](https://parlay-api.com/postman) is curated separately and uses `api_key`. Its first folder includes a public demo that reads current prices.

### Insomnia

[Open the NFL moneyline request in Insomnia](https://app.insomnia.rest/run?curl=curl%20%27https%3A%2F%2Fparlay-api.com%2Fv1%2Fsandbox%2Fsports%2Famericanfootball_nfl%2Fodds%3Fregions%3Dus%26markets%3Dh2h%27). The browser link requires an Insomnia sign-in and the desktop app. To try the same request locally without an account, open the **local Scratch Pad**, choose **Import** in the collection header and paste this command from the clipboard. Review the GET and select **Send**.

```sh
curl 'https://parlay-api.com/v1/sandbox/sports/americanfootball_nfl/odds?regions=us&markets=h2h'
```

In the first event, find its home and away teams. Open one bookmaker’s `h2h` market and match each team to its `name` and `price` in `outcomes`. These are fictional NFL prices. To inspect current data, [open the public preview](https://parlay-api.com/try).

To explore the other requests, import [the v4 collection file](insomnia/ParlayAPI.insomnia_collection.json) with **Import → File**. For account-backed requests, [get a ParlayAPI key](https://parlay-api.com/signup?utm_source=github&utm_medium=api_client&utm_campaign=insomnia_first_response&utm_content=readme) and configure `apiKey` in a private local environment. Keep the shared collection free of credentials. [Kong’s import guide](https://developer.konghq.com/insomnia/import-export/) · [Local Scratch Pad](https://developer.konghq.com/insomnia/storage/)

### HTTPie

- **HTTPie Desktop / Web**: import the Postman collection file (HTTPie's importer accepts Postman v2.1).

With [HTTPie CLI](https://httpie.io/docs/cli) installed, run this from the repository root to read one fictional NFL scoreboard. It needs no account key.

```sh
sh httpie/keyless.sh --first
```

Find a game with `is_sandbox: true` and `completed: true`. Match each entry in `scores` to the home or away team by its `name`. The sample numbers change every minute. Scores are strings, and `"0"` is a real score, so keep it when parsing. If a team's score is missing, leave it unknown.

Use `sh httpie/keyless.sh --all` for the full keyless collection. The script stops on an HTTP error, including a 429. The no-argument command also runs the full collection. For account-backed research, [set up your own API key](https://parlay-api.com/signup?utm_source=github&utm_medium=api_client&utm_campaign=httpie_first_score) and check access and request costs for the route you need.

**Before switching to real prices**, check your [dashboard](https://parlay-api.com/dashboard). To see just your remaining credits in a terminal, run the separate Python 3 helper below from the repository root. It makes one zero-credit usage request, which can start a trial that begins on first use. Enter your key only at the hidden prompt. An unsuccessful check leaves your balance unknown.

```sh
python3 -I httpie/balance.py
```

For example, following NFL moneylines in one US region every minute for four hours on four Sundays takes 960 credits at one credit per check. Adding spreads to every check doubles that to 1,920. Allow for other usage and retries. If all four Sundays fall within the rest of this UTC calendar month, compare that amount with your remaining balance. Existing users can [review upgrades](https://parlay-api.com/upgrade). For a new account, the two-market schedule fits [Starter monthly](https://parlay-api.com/signup?tier=starter&billing_interval=month&utm_source=github&utm_medium=api_client&utm_campaign=httpie_sundays&utm_content=two_markets).

## Verified against production

All 16 keyless requests passed on 2026-12-24 with `@usebruno/cli` (16 of 16 requests and assertions). To run the same check today:

```sh
cd bruno/parlayapi
npx @usebruno/cli run keyless -r --env Default
```

## Quotas, honestly

- The **keyless folders cost nothing and need no account**: sandbox, live scoreboard, calculators, meta, and prediction-market search. The sandbox generates fictional examples. The scoreboard and prediction-market search return the current published records. Keyless surfaces are rate-limited per IP, so do not hammer them.
- Keyed requests use your account's plan and the cost of the selected route and filters. Check [current plans](https://parlay-api.com/pricing) and [route cost metadata](https://parlay-api.com/v1/meta/credit-costs) before running a folder. A successful HTTP response can contain an empty market or event list, for example when a sport is between seasons or no book has posted the market yet.
### Why did a call fail with one credit left?

333 billed player props pages at 3 credits each use 999 of 1,000 credits. With no other usage or grants, you can still afford one standard NFL moneyline check in one region. Another props page needs 3 credits, and the NFL arbitrage example needs 10.

Run **Account usage (keyed)** by itself for 0 credits. Compare `credits_remaining` with the cost of your next request. Keep the response private because it includes your email and key fingerprint. In Postman, the test results show which examples fit the budget. The scripts never retry, follow a page or change your plan.

- **403** with `OUT_OF_USAGE_CREDITS` or `CREDIT_LIMIT_REACHED` means this request exceeded the available budget. Check `detail.credits_reset_at` when present or `period_end` in Account usage. To keep your schedule, [compare plans](https://parlay-api.com/pricing) and [review upgrade options in Billing](https://parlay-api.com/dashboard/billing). Other 403s can have different causes.
- **402** or `payment_failed: true` calls for checking your payment status in Billing first.
- **401** means check your key. For **429**, respect `Retry-After` before sending another request.

## Related

- [Download the separate Postman collection from parlay-api.com](https://parlay-api.com/collections/postman.json). Its [setup page](https://parlay-api.com/postman) describes the included requests.
- API docs: [parlay-api.com/docs](https://parlay-api.com/docs) and [OpenAPI spec](https://parlay-api.com/openapi.json)
- SDKs and ecosystem: [Python](https://github.com/JacobiusMakes/parlay-api-python), [JS](https://github.com/JacobiusMakes/parlay-api-js), [R](https://github.com/JacobiusMakes/parlayapiR), [Google Sheets](https://github.com/JacobiusMakes/parlayapi-sheets), [Raycast](https://github.com/JacobiusMakes/parlayapi-raycast), [MCP server](https://github.com/JacobiusMakes/parlay-api-mcp), [Discord bot](https://github.com/JacobiusMakes/parlayapi-discord-bot)

## Regenerating

All four outputs are generated from one request catalog in [`tools/generate.py`](tools/generate.py):

```sh
python3 tools/generate.py
```

Edit the catalog there, regenerate, and the Bruno, Postman, Insomnia, and HTTPie files stay in sync.

## License

MIT

---

Part of the [ParlayAPI](https://parlay-api.com) ecosystem: a sports odds API with a free tier of 1,000 credits per month, no card required. Explore all the tools at [github.com/JacobiusMakes](https://github.com/JacobiusMakes).
