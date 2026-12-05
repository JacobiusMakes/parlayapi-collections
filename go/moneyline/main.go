// Command moneyline reads a saved NBA preview or calculates the overround of
// two American prices. Run it without arguments for a fictional example.
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"os"
	"strconv"
	"strings"
)

const example = `{
  "demo": true, "sport_key": "basketball_nba", "events_returned": 1,
  "events": [{
    "id": "example-1", "away_team": "Comets", "home_team": "Owls",
    "bookmakers": [
      {"key": "demo-north", "markets": [{"key": "h2h", "outcomes": [
        {"name": "Owls", "price": -125}, {"name": "Comets", "price": 105}
      ]}]},
      {"key": "demo-south", "markets": [{"key": "h2h", "outcomes": [
        {"name": "Comets", "price": 115}
      ]}]}
    ]
  }]
}`

// Implied probability from a signed American price, before removing the margin.
func implied(price float64) float64 {
	if price < 0 {
		return -price / (-price + 100)
	}
	return 100 / (price + 100)
}

type outcome struct {
	Name  string
	Price *float64
}

type market struct {
	Key      string
	Outcomes []outcome
}

type book struct {
	Key     string
	Markets []market
}

type event struct {
	ID         string
	Sport      string `json:"sport_key"`
	Away       string `json:"away_team"`
	Home       string `json:"home_team"`
	Bookmakers []book
}

// Match by team name inside one market. A quote from another book cannot fill a gap.
func teamPrices(m market, away, home string) (float64, float64, bool) {
	if len(m.Outcomes) != 2 {
		return 0, 0, false
	}
	var a, h float64
	for _, o := range m.Outcomes {
		if o.Price == nil || (*o.Price > -100 && *o.Price < 100) {
			return 0, 0, false
		}
		switch o.Name {
		case away:
			a = *o.Price
		case home:
			h = *o.Price
		}
	}
	return a, h, a != 0 && h != 0
}

func report(raw []byte) (string, error) {
	var board struct {
		Demo   bool
		Sport  string `json:"sport_key"`
		Count  *int   `json:"events_returned"`
		Events []event
	}
	if err := json.Unmarshal(raw, &board); err != nil {
		return "", err
	}
	if !board.Demo || board.Sport != "basketball_nba" || board.Events == nil ||
		board.Count == nil || *board.Count != len(board.Events) {
		return "", fmt.Errorf("expected an NBA preview with an events array and matching events_returned")
	}
	if len(board.Events) == 0 {
		return "The preview returned zero events for this request.\n", nil
	}
	var out bytes.Buffer
	for _, e := range board.Events {
		if strings.TrimSpace(e.ID) == "" || strings.TrimSpace(e.Away) == "" || strings.TrimSpace(e.Home) == "" ||
			e.Away == e.Home || (e.Sport != "" && e.Sport != board.Sport) || e.Bookmakers == nil {
			return "", fmt.Errorf("event is missing its identity or bookmakers, or has a conflicting sport")
		}
		fmt.Fprintf(&out, "%s at %s\n", e.Away, e.Home)
		seen := false
		for _, b := range e.Bookmakers {
			if strings.TrimSpace(b.Key) == "" {
				continue
			}
			for _, m := range b.Markets {
				if m.Key != "h2h" {
					continue
				}
				seen = true
				a, h, ok := teamPrices(m, e.Away, e.Home)
				if !ok {
					fmt.Fprintf(&out, "  %s: no complete two-team price pair\n", b.Key)
					continue
				}
				awayPct, homePct := 100*implied(a), 100*implied(h)
				fmt.Fprintf(&out, "  %s: %s %+g (%.2f%%), %s %+g (%.2f%%)\n",
					b.Key, e.Away, a, awayPct, e.Home, h, homePct)
				fmt.Fprintf(&out, "    Sum %.2f%% | overround %+.2f percentage points\n",
					awayPct+homePct, awayPct+homePct-100)
			}
		}
		if !seen {
			fmt.Fprintln(&out, "  No identified bookmaker supplied an h2h market here.")
		}
	}
	return out.String(), nil
}

const usage = "Usage: moneyline [board.json] | moneyline --prices PRICE_A PRICE_B"

func comparePrices(args []string) (string, error) {
	if len(args) != 2 {
		return "", fmt.Errorf("supply the two sides of one moneyline: moneyline --prices +105 -125")
	}
	var prices [2]int64
	for i, arg := range args {
		price, err := strconv.ParseInt(arg, 10, 64)
		if err != nil || (price > -100 && price < 100) {
			return "", fmt.Errorf("use whole American prices of +100 or higher, or -100 or lower")
		}
		prices[i] = price
	}
	a, b := 100*implied(float64(prices[0])), 100*implied(float64(prices[1]))
	return fmt.Sprintf("Side A %+d (%.2f%%), Side B %+d (%.2f%%)\nSum %.2f%% | overround %+.2f percentage points\n",
		prices[0], a, prices[1], b, a+b, a+b-100), nil
}

func main() {
	if len(os.Args) > 1 && os.Args[1] == "--prices" {
		result, err := comparePrices(os.Args[2:])
		if err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(2)
		}
		fmt.Print(result)
		return
	}
	if len(os.Args) == 2 && (os.Args[1] == "--help" || os.Args[1] == "-h") {
		fmt.Println(usage)
		return
	}
	raw := []byte(example)
	switch len(os.Args) {
	case 1:
		fmt.Println("Fictional basketball example")
	case 2:
		var err error
		raw, err = os.ReadFile(os.Args[1])
		if err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
	default:
		fmt.Fprintln(os.Stderr, usage)
		os.Exit(2)
	}
	result, err := report(raw)
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(1)
	}
	fmt.Print(result)
}
