import csv

games = {}
with open("doubleheader.csv", newline="", encoding="utf-8-sig") as f:
    for row in csv.DictReader(f):
        game_id = (row.get("game_id") or "").strip()
        if not game_id:
            raise ValueError("Missing game ID")
        key = ("demo", game_id)
        if key in games and games[key] != row:
            raise ValueError(f"Conflicting final for {game_id}")
        games[key] = row

for (_, game_id), g in games.items():
    print(game_id, g["away"], g["away_runs"], g["home"], g["home_runs"])
