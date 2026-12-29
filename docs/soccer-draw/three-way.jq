# Inspect one soccer event with American prices and a full-time h2h market.
def team_name: type == "string" and (gsub("\\s"; "") | length) > 0;
def american_price: type == "number" and floor == . and (. <= -100 or . >= 100);

def quote($outcomes; $name):
  [$outcomes[] | select(.name == $name)] as $matches
  | if ($matches | length) == 0 then {issue: "missing"}
    elif ($matches | length) > 1 then {issue: "repeated"}
    elif ($matches[0].price | american_price) then {price: $matches[0].price}
    else {issue: "unpriced"}
    end;

if (.id | team_name) and (.sport_key | type == "string" and startswith("soccer_"))
   and (.home_team | team_name) and (.away_team | team_name)
   and ([.home_team, "Draw", .away_team] | unique | length == 3)
   and (.bookmakers | type == "array")
then . else error("Expected one identified soccer event with two named teams and a bookmakers array") end
| . as $game
| [$game.home_team, "Draw", $game.away_team] as $names
| [ $game.bookmakers[]
    | if (.key | team_name) and (.markets | type == "array")
      then . else error("Expected a named bookmaker with a markets array") end
    | . as $book | [.markets[] | select(.key == "h2h")] as $markets
    | if ($markets | length) != 1 then
        {book: $book.key, issues: ["Expected one h2h market, found \($markets | length)"], quotes: []}
      elif ($markets[0].outcomes | type) != "array" then
        {book: $book.key, issues: ["No outcomes array"], quotes: []}
      else $markets[0].outcomes as $outcomes
        | [$names[] as $name | {name: $name} + quote($outcomes; $name)] as $quotes
        | {book: $book.key, quotes: $quotes,
           issues: ([$quotes[] | select(.issue) | "\(.name) \(.issue)"]
                   + (if any($outcomes[]; .name as $name | ($names | index($name)) == null)
                      then ["Unexpected outcome"] else [] end))}
      end
  ]
# For one event, count each exact source key once. Ignore display order.
| group_by(.book)
| map(unique_by([.quotes, .issues])
      | if length == 1 then .[0]
        else {book: .[0].book,
              issues: ["Conflicting rows for this book"],
              quotes: [$names[] | {name: ., issue: "conflict"}]}
        end)
