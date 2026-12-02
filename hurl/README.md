# Test the two sides of a moneyline

A scoreboard integration can receive HTTP 200 even when its two quotes belong to the same team. This contract checks a fictional Chiefs–Bills fixture, the first book’s moneyline, and one integer American price for each team. The values can change without breaking the check.

From the root of this collection, run:

```sh
hurl --test --no-jsonpath-coercion --variable base=https://parlay-api.com --report-junit nfl-contract.xml hurl/nfl-moneyline.hurl
```

Hurl exits unsuccessfully on an assertion failure. Publish `nfl-contract.xml` as a JUnit report in your CI system to see which check failed. To test a fixture server of your own, change `base` to its origin. The test expects these two named teams in the first event from this specific sandbox fixture.

[Install Hurl](https://hurl.dev/docs/installation.html) · [Inspect a current board in the public preview](https://parlay-api.com/try)

## Test a real project

Once your consumer passes the fictional fixture, choose your sport in the [public preview](https://parlay-api.com/try) and inspect the bookmakers returned for its moneyline sample. To test your own authenticated request, [create a project API key](https://parlay-api.com/signup?utm_source=github&utm_medium=api_client&utm_campaign=api_client_research&utm_content=hurl). Read the cost for that route in the documentation and supply the key privately in your test environment.
