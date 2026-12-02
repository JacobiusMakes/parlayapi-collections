# A fixed fictional game for testing a feed consumer. One request, no API key.
GET {{base}}/v1/sandbox/sports/americanfootball_nfl/odds?regions=us&markets=h2h
Accept: application/json
HTTP 200
[Asserts]
header "Content-Type" startsWith "application/json"
jsonpath "$[0].id" nth 0 startsWith "sandbox_"
jsonpath "$[0].sport_key" nth 0 == "americanfootball_nfl"
jsonpath "$[0].home_team" nth 0 == "Kansas City Chiefs"
jsonpath "$[0].away_team" nth 0 == "Buffalo Bills"
jsonpath "$[0].bookmakers[0].key" nth 0 isString
jsonpath "$[0].bookmakers[0].markets[0].key" nth 0 == "h2h"
jsonpath "$[0].bookmakers[0].markets[0].outcomes[*]" count == 2
jsonpath "$[0].bookmakers[0].markets[0].outcomes[?(@.name == 'Kansas City Chiefs')].price" count == 1
jsonpath "$[0].bookmakers[0].markets[0].outcomes[?(@.name == 'Buffalo Bills')].price" count == 1
jsonpath "$[0].bookmakers[0].markets[0].outcomes[0].price" nth 0 isInteger
jsonpath "$[0].bookmakers[0].markets[0].outcomes[1].price" nth 0 isInteger
