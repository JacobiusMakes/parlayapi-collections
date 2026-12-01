# Read a sports odds response in Hoppscotch

[Download the collection JSON](https://raw.githubusercontent.com/JacobiusMakes/parlayapi-collections/main/hoppscotch/first-response.json). Both requests work without an API key. You can also inspect a saved fictional response before sending either request.

1. In the REST client's **Collections** panel, choose **Import**, then **Import from Hoppscotch**. Select the downloaded JSON and confirm. The collection contains two GET requests and one saved response.
2. Expand **Read a fictional NFL moneyline** and open **Fictional two-team example**. Find the `h2h` market under Example Book. Harbor Owls at −125 and Prairie Foxes at +105 are the two outcomes of that one market. These teams, prices and timestamps are invented for the example.
3. Open the NFL request and select **Send**. Its tests check for a sandbox fixture and two named team prices from a single bookmaker. The generated teams and prices can differ from the saved example.
4. Send **Check the public NBA sample**. Inspect `events_returned`, then open `events` for the team names. The response contains up to five events. An empty array is a valid response. For an event with prices, read the bookmaker, market and its own `last_update` together. The scheduled game start is in `commence_time`.

The same collection runs from a terminal with Node.js 22 or later. From the repository root, run

```sh
npx --yes --package=@hoppscotch/cli@0.31.4 hopp test hoppscotch/first-response.json
```

## Try one request with your own key

For data available on your plan, [create a free account](https://parlay-api.com/signup?utm_source=github&utm_medium=api_client&utm_campaign=hoppscotch_first_response&utm_content=walkthrough). Use a new request in the Hoppscotch desktop app with its native interceptor. In a local environment, mark `parlay_key` as a secret, set its current value to your own key, and select that environment. Configure these fields locally.

| Field | Value |
| --- | --- |
| Method | GET |
| URL | `https://parlay-api.com/v1/sports/basketball_nba/odds` |
| Query parameters | `regions=us`, `markets=h2h`, `bookmakers=draftkings`, `oddsFormat=american` |
| Header | `X-API-Key: <<parlay_key>>` |

Send once. This request uses the account's sports odds allowance. A successful response can contain zero events or no matching bookmaker. If prices are present, check the event, bookmaker, two named teams and market timestamp. For an HTTP error, capture its status and request ID before changing the scope. Keep the key on your machine and share the two anonymous requests with teammates. [API documentation](https://parlay-api.com/docs) · [Hoppscotch collection import](https://docs.hoppscotch.io/documentation/features/collections) · [Hoppscotch CLI](https://docs.hoppscotch.io/documentation/clients/cli/overview)
