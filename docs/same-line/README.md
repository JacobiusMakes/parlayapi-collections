# Same Line · Compare NBA odds from The Odds API and ParlayAPI

[Try the browser version](https://jacobiusmakes.github.io/parlayapi-collections/same-line/) or open `index.html` on your computer. The comparison runs offline with JavaScript enabled. ParlayAPI publishes this tool. The fictional data illustrates a comparison method and supplies no measurements of either provider.

Both fictional feeds quote Austin at 1.91. Austin wins 105–100. A spread of −4.5 covers and −5.5 misses. Change the winning margin in the browser to see why comparing price alone is misleading.

## Run it with Node.js 18 or later

From this folder, run the two included response files. No packages or account are required.

```sh
node compare.cjs the-odds-api.json parlayapi.json
```

Expected totals are `{"matched":2,"line":1,"onlyA":1,"onlyB":1,"invalid":0}`. The moneyline and total match on selection, the spread differs, and each response has a different extra book. Inspect the event IDs, prices and market timestamps in `rows`. The two sides can have different prices even when the line matches. The command exits successfully for a valid comparison with differences, and exits with an error for unreadable or unsupported input.

## Check your own migration

1. Save two authorized full-game odds response arrays for `basketball_nba`. Use [The Odds API v4](https://the-odds-api.com/liveapi/guides/v4/#get-odds) and the [ParlayAPI odds route](https://parlay-api.com/docs#odds). Match the region, game window and markets. Check [costs](https://parlay-api.com/tools/cost-calculator) before any metered calls. The [keyless preview](https://parlay-api.com/try) is useful for exploring a moneyline, but it returns a different envelope.
2. Select decimal odds and ISO times. Keep only h2h, spreads and totals. Save response bodies alone, with no request URLs, keys or headers. Keep all real files and reports out of public repositories. Use the two file controls in the browser, or supply your local paths to the command in the same order as the example.
3. Inspect differences before counting them. We match by trimmed home and away names, start instant, book key, market and outcome. Event IDs are retained separately. A changed start or name can split a fixture. Check manual aliases, market rules, staleness and the times you captured the files. A row found in only one snapshot cannot establish long-term availability.

The checker accepts two files up to 2 MiB each with at most 100 events and 1,500 bookmaker markets apiece. Use timestamps with a zone, seconds and up to three fractional digits. Missing market clocks remain unknown. Prices must be numbers greater than 1 and below 100. Incomplete or explicitly suspended pairs need review. Empty arrays provide no evidence of coverage.

Run `node --test tests/same-line.test.cjs` from the repository root to check the fixtures, browser and command-line parity, and mismatched or invalid inputs.
