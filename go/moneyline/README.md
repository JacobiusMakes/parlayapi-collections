# Why do two basketball moneyline prices add up to 104.34%?

The Comets are +105. The Owls are −125. Only one team can win. What happens if you convert both prices to probabilities?

[Run the example in the Go Playground](https://go.dev/play/p/7_tNLOjW4Nu). Press **Run**, change the Comets price from `105` to `125`, and run it again. The example uses two fictional teams and needs no account or API key.

| At the same bookmaker | Comets | Owls | Sum |
| --- | ---: | ---: | ---: |
| Original prices | +105 → 48.78% | −125 → 55.56% | 104.34% |
| After your edit | +125 → 44.44% | −125 → 55.56% | 100.00% |

For positive American odds, divide 100 by the price plus 100. For negative odds, divide the absolute price by the absolute price plus 100. In the first row the implied probabilities exceed 100% by **4.34 percentage points**. That excess is the *overround*. It describes the quoted pair. It cannot tell you which team will win or how much the bookmaker will earn.

The second fictional bookmaker lists only the Comets. The program leaves its overround unknown. It matches teams by name inside one event, one bookmaker and one head-to-head market (`h2h`), even when the home team appears first.

## Try a published NBA preview

With Go installed, open a terminal in this directory. The first command saves one public response to `board.json`. The second reads that file locally.

```sh
curl --fail --silent --show-error --max-time 20 \
  'https://parlay-api.com/v1/try/basketball_nba/odds' -o board.json &&
  go run main.go board.json
```

A successful response can contain up to five events. If the response contains an empty events array and reports zero events, the program says so. If the download fails, the command stops. Each result reflects the saved response. Check the market’s available update time before interpreting a price as current.

To inspect the JSON fields without installing Go, [open the browser console](https://jacobiusmakes.github.io/parlayapi-collections/). For a project that needs authenticated requests, [review route costs](https://parlay-api.com/v1/meta/credit-costs) and [get a ParlayAPI key](https://parlay-api.com/signup?utm_source=github&utm_medium=developer_example&utm_campaign=go_moneyline_reader).
