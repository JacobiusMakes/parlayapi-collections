# Give an assistant two read-only sports data tools

Use the [OpenAPI schema](https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/main/openapi/sports-data-preview.json) to read a moneyline preview or check historical coverage for a sport and source. Both operations use the public ParlayAPI server and work without a key.

| Operation | Try asking | What to inspect |
|---|---|---|
| `getMoneylinePreview` | “Show the first NBA game returned. Quote both teams’ prices from one bookmaker and give the market update time in UTC.” | In `events`, match both named outcomes inside the same bookmaker’s `h2h` market. Prices are American odds. |
| `getHistoricalCoverage` | “Which dates bound the archived NBA rows for the draftkings source, and how many rows were recorded?” | Use `basketball_nba` and `draftkings`. Read `summary.total_rows`, `earliest_date` and `latest_date` after checking the returned sport and source. |

## Import and test

Open the [interactive browser console](https://jacobiusmakes.github.io/parlayapi-collections/) to execute either operation and inspect the response before connecting a client.

In an OpenAPI client, import the schema URL above and use the production server listed in the file. For an existing GPT that you have permission to edit and that supports Actions, open its action settings, import the URL, select **None** for authentication and try the first question in Preview. Workspace settings must allow requests to `parlay-api.com`. [OpenAI action configuration](https://help.openai.com/en/articles/9442513-configuring-actions-in-gpts)

You can inspect the same requests directly.

```sh
curl --fail --show-error 'https://parlay-api.com/v1/try/basketball_nba/odds'
curl --fail --show-error 'https://parlay-api.com/v1/historical/coverage?sport_key=basketball_nba&source=draftkings'
```

## Check a preview and archive together

From this repository’s root, run the [Arazzo workflow](check-sport-coverage.arazzo.json) with Jentic’s runner. This uses the public endpoints and requires no account or API key.

```sh
uvx --from 'arazzo-runner==0.9.6' arazzo-runner execute-workflow openapi/check-sport-coverage.arazzo.json \
  --workflow-id checkSportCoverage \
  --inputs '{"sport_key":"basketball_nba","archive_source":"draftkings"}'
```

The second request uses the sport key returned by the preview. The workflow checks the returned archive filters and reports the preview event count, source, archive row count and first and last game dates. A valid empty archive has zero rows and null date bounds. If a step fails or an output is missing, leave the result unknown. The preview and archive describe different scopes. Matching sport keys alone cannot establish that an archived row contains a particular live quote.

## Interpret the response

For prices, report the event, book, market, named outcome and returned timestamp together. A game start time describes the fixture. A market’s `last_update` describes the quote. If a timestamp or the other side is absent, say which field is missing. The preview returns up to five events, so an empty list means the preview returned no events. If the service returns 429, wait for the interval in `Retry-After`.

For coverage, [look up NBA archive source keys](https://parlay-api.com/v1/historical/coverage?sport_key=basketball_nba) first. Copy the exact value from `by_source[].source`. The preview’s bookmaker key and the archive key can differ. Check `filters_applied` and use the exact sport/source intersection. Zero rows means that pair had no rows in the reported archive. A positive count and two dates leave open whether a particular date, fixture or market was priced. The full response also includes general archive notes.

For a larger integration, [get an API key](https://parlay-api.com/signup?utm_source=github&utm_medium=openapi&utm_campaign=sports_data_preview&utm_content=guide) and use the [keyed request guide](https://parlay-api.com/getting-started). Check plan access and endpoint costs before running repeated requests.
