package main

import (
	"strings"
	"testing"
)

func TestWorkedExample(t *testing.T) {
	got, err := report([]byte(example))
	if err != nil {
		t.Fatal(err)
	}
	want := "Comets at Owls\n" +
		"  demo-north: Comets +105 (48.78%), Owls -125 (55.56%)\n" +
		"    Sum 104.34% | overround +4.34 percentage points\n" +
		"  demo-south: no complete two-team price pair\n"
	if got != want {
		t.Fatalf("unexpected result:\n%s", got)
	}
	sameSum, err := report([]byte(strings.Replace(example, "105", "125", 1)))
	if err != nil || !strings.Contains(sameSum, "Sum 100.00%") {
		t.Fatalf("edited fixture: %q, %v", sameSum, err)
	}
}

func TestUnusablePairCannotBorrowFromAnotherBook(t *testing.T) {
	for _, replacement := range []string{
		`{"name":"Comets","price":120}`,
		`{"name":"Draw","price":105}`,
		`{"name":"Owls","price":null}`,
		`{"name":"Owls"}`,
		`{"name":"Owls","price":0}`,
		`{"name":"Owls","price":1.85}`,
		`{"name":"Owls","price":-125},{"name":"Draw","price":250}`,
	} {
		raw := strings.Replace(example, `{"name": "Owls", "price": -125}`, replacement, 1)
		got, err := report([]byte(raw))
		if err != nil || strings.Contains(got, "overround") || strings.Count(got, "no complete") != 2 {
			t.Errorf("%s: %q, %v", replacement, got, err)
		}
	}
}

func TestEmptyVersusUnusablePreview(t *testing.T) {
	const empty = `{"demo":true,"sport_key":"basketball_nba","events_returned":0,"events":[]}`
	got, err := report([]byte(empty))
	if err != nil || !strings.Contains(got, "zero events") {
		t.Fatalf("empty: %q, %v", got, err)
	}
	for _, raw := range []string{
		"<html>", "{}", "null", empty + "[]",
		strings.Replace(empty, "[]", "null", 1),
		strings.Replace(empty, "0", "1", 1),
		strings.Replace(empty, "basketball_nba", "soccer_epl", 1),
		strings.Replace(empty, "true", "false", 1),
		strings.Replace(example, `"id": "example-1"`, `"id": "example-1", "sport_key":"baseball_mlb"`, 1),
		strings.Replace(example, `"home_team": "Owls"`, `"home_team": "Comets"`, 1),
	} {
		if result, err := report([]byte(raw)); err == nil || result != "" {
			t.Errorf("expected an error and empty output: %q", raw)
		}
	}
}
