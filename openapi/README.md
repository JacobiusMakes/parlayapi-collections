# Give an assistant two read-only sports data tools

Use the [OpenAPI schema](https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/main/openapi/sports-data-preview.json) to read a moneyline preview or check historical coverage for a sport and source. Both operations use the public ParlayAPI server and work without a key.

| Operation | Try asking | What to inspect |
|---|---|---|
| `getMoneylinePreview` | “Show the first NBA game returned. Quote both teams’ prices from one bookmaker and give the market update time in UTC.” | In `events`, match both named outcomes inside the same bookmaker’s `h2h` market. Prices are American odds. |
| `getHistoricalCoverage` | “Which dates bound the archived NBA rows for the draftkings source, and how many rows were recorded?” | Use `basketball_nba` and `draftkings`. Read `summary.total_rows`, `earliest_date` and `latest_date` after checking the returned sport and source. |

## Can my GPT find a draw price?

For GPT Actions, import the schema above with authentication set to None. If you copied an older version, replace it with 1.1.1. This version shortens the archive description to fit [OpenAI’s action limits](https://developers.openai.com/api/docs/actions/production). Check that both operations appear before trying this prompt.

> Call getMoneylinePreview once for soccer_epl. For the first match, list each bookmaker with prices for both teams and Draw in the same h2h market. Include the market update time in UTC if present. Flag any missing side. If there is no match, say what the response showed. Do not fill in missing prices.

The preview cannot filter by region. For UK books, [check one fixture with the separate UK request](https://jacobiusmakes.github.io/parlayapi-collections/soccer-draw/#uk) in your own client. Keep your key out of chat. A missing draw at one book stays missing even if another book quotes it.

For personal pre-match research over eight two-hour matchdays, the whole available Premier League board costs one credit per check for one market in one region. Checking each minute uses 960 credits ([Free](https://parlay-api.com/signup?utm_source=github&utm_medium=openapi&utm_campaign=gpt_epl_draw&utm_content=minute)). Every ten seconds uses 5,760 ([Starter monthly](https://parlay-api.com/signup?tier=starter&billing_interval=month&utm_source=github&utm_medium=openapi&utm_campaign=gpt_epl_draw&utm_content=ten_seconds)). Allow for other calls and retries. Polling more often can return the same quote.

## Find the right source before a backtest

> Which NBA archive keys contain “draftkings”? List the exact keys, row counts and game dates separately. Then check the one ending in <code>_open</code> on its own.

Call `getHistoricalCoverage` with only `sport_key=basketball_nba`. In the browser console, clear the example source first. Check that `filters_applied.source` is null. Read `by_source` and copy the exact key for the second request. If your copy requires a source, reimport the current schema for discovery.

On December 22, 2026, [draftkings](https://parlay-api.com/v1/historical/coverage?sport_key=basketball_nba&source=draftkings) started on May 10 in the NBA summary, while [draftkings_open](https://parlay-api.com/v1/historical/coverage?sport_key=basketball_nba&source=draftkings_open) started on October 5. A June game falls outside the second span. The first span alone cannot tell you whether that game has a closing price. Check a priced sample before choosing a plan. These dates describe fixtures, not when a quote reached a client.

## Até que dia vai o arquivo do Brasileirão?

> Use getHistoricalCoverage uma vez com sport_key igual a soccer_brazil_campeonato, sem enviar source. Confira os filtros. Mostre a última data do resumo e quantas fontes têm essa data como limite final. Se faltarem dados, diga o que faltou. Não procure preços nem peça uma chave.

[Confira a resposta no JSON](https://parlay-api.com/v1/historical/coverage?sport_key=soccer_brazil_campeonato). Compare `summary.latest_date` com `last_d` de cada item em `by_source`. Em 29/12/2026, 22 das 27 fontes terminavam em 03/12. O resumo conta identificadores de fontes, inclusive variantes da mesma casa.

[Veja qual plano alcança o dia em UTC](https://jacobiusmakes.github.io/parlayapi-collections/brasileirao/#openapi). Clique em **Consultar sem chave** e depois em **Usar a última data do resumo**. A consulta de cobertura é gratuita. Uma consulta de odds é separada e pode vir vazia.

## Which NBA dates can I request?

Both public tools work without a key. For a **separate keyed historical odds query**, count back from the time of your request to midnight UTC on the game date. Budget 10 credits for one NBA date, one moneyline market and one US region. Checking the archive summary does not download those odds.

| Time since that UTC midnight | Example for one game date |
|---|---|
| 36 hours | [Start on Free](https://parlay-api.com/signup?utm_source=github&utm_medium=openapi&utm_campaign=nba_source_dates&utm_content=free_36h) with up to 48 hours of history |
| 120 hours | [Choose Starter monthly](https://parlay-api.com/signup?tier=starter&billing_interval=month&utm_source=github&utm_medium=openapi&utm_campaign=nba_source_dates&utm_content=starter_120h) at $5 per month with up to 168 hours of history |

[Estimate another date](https://jacobiusmakes.github.io/parlayapi-collections/archive-check/) for a listed source or [compare plan limits](https://parlay-api.com/pricing). The date checker covers selected source keys. Keep variants such as `draftkings_open` separate. If you have an account, [check your current plan](https://parlay-api.com/dashboard/billing).

## Import and test

Open the [interactive browser console](https://jacobiusmakes.github.io/parlayapi-collections/) to execute either operation and inspect the response before connecting a client.

In an OpenAPI client, import the schema URL above and use the production server listed in the file. For an existing GPT that you have permission to edit and that supports Actions, open its action settings, import the URL, select **None** for authentication and try the first question in Preview. Workspace settings must allow requests to `parlay-api.com`. [OpenAI action configuration](https://help.openai.com/en/articles/9442513-configuring-actions-in-gpts)

You can inspect the same requests directly.

```sh
curl --fail --show-error 'https://parlay-api.com/v1/try/basketball_nba/odds'
curl --fail --show-error 'https://parlay-api.com/v1/historical/coverage?sport_key=basketball_nba'
curl --fail --show-error 'https://parlay-api.com/v1/historical/coverage?sport_key=basketball_nba&source=draftkings'
curl --fail --show-error 'https://parlay-api.com/v1/historical/coverage?sport_key=basketball_nba&source=draftkings_open'
```

## Check a preview and archive together

From this repository’s root, run the [Arazzo workflow](check-sport-coverage.arazzo.json) with Jentic’s runner. This uses the public endpoints and requires no account or API key.

```sh
uvx --from 'arazzo-runner==0.9.6' arazzo-runner execute-workflow openapi/check-sport-coverage.arazzo.json \
  --workflow-id checkSportCoverage \
  --inputs '{"sport_key":"basketball_nba","archive_source":"draftkings"}'
```

The second request uses the sport key returned by the preview. The workflow checks the returned archive filters and reports the preview event count, source, archive row count and first and last game dates. A valid empty archive has zero rows and no date bounds. The service can return empty strings or null for those dates. If a step fails or an output is missing, leave the result unknown. The preview and archive describe different scopes. Matching sport keys alone cannot establish that an archived row contains a particular live quote.

## Interpret the response

For prices, report the event, book, market, named outcome and returned timestamp together. A game start time describes the fixture. A market’s `last_update` describes the quote. If a timestamp or the other side is absent, say which field is missing. The preview returns up to five events, so an empty list means the preview returned no events. If the service returns 429, wait for the interval in `Retry-After`.

For coverage, [look up NBA archive source keys](https://parlay-api.com/v1/historical/coverage?sport_key=basketball_nba) first. Copy the exact value from `by_source[].source`. The preview’s bookmaker key and the archive key can differ. Check `filters_applied` and use the exact sport/source intersection. Zero rows means that pair had no rows in the reported archive. A positive count and two dates leave open whether a particular date, fixture or market was priced. The full response also includes general archive notes.

For a larger integration, [get an API key](https://parlay-api.com/signup?utm_source=github&utm_medium=openapi&utm_campaign=sports_data_preview&utm_content=guide) and use the [keyed request guide](https://parlay-api.com/getting-started). Check plan access and endpoint costs before running repeated requests.
