// One fictional game, one book and one home moneyline. Not a wire decoder.
export function replay(events, maxAge = 5) {
  if (!Array.isArray(events) || !Number.isSafeInteger(maxAge) || maxAge < 0)
    throw new TypeError("Expected a list and an age in whole seconds");
  let ready = false, last = -1, seen = null, price = null;
  return events.map(({second, kind, complete, rows}) => {
    if (!Number.isSafeInteger(second) || second < 0 || second <= last)
      throw new RangeError("Expected increasing local seconds");
    last = second;
    if (kind === "disconnect" || kind === "seed") {
      price = seen = null;
      ready = kind === "seed" && complete === true;
    }
    if (kind === "seed" || kind === "update") {
      if (!Array.isArray(rows)) throw new TypeError("Rows missing");
      const matching = rows.filter(r => r?.event_id === "game-7" && r.bookmaker === "North");
      if (ready && (kind === "seed" || matching.length)) {
        const r = matching.length === 1 ? matching[0] : null;
        const usable = r?.home_team === "Mesa" && r.away_team === "Harbor"
          && (!Object.hasOwn(r,"available") || r.available === true)
          && (!Object.hasOwn(r,"action") || r.action === "upsert")
          && Number.isSafeInteger(r.home_ml) && Math.abs(r.home_ml) >= 100;
        price = usable ? r.home_ml : null;
        seen = usable ? second : null;
      }
    } else if (kind !== "heartbeat" && kind !== "disconnect") {
      throw new TypeError("Unknown replay event");
    }
    const age = seen === null ? null : second - seen;
    return {second, ready, age, display: ready && age !== null && age <= maxAge ? price : null};
  });
}

if (typeof process !== "undefined" && process.versions?.node && process.argv[1]) {
  const {pathToFileURL} = await import("node:url");
  if (pathToFileURL(process.argv[1]).href === import.meta.url) {
    const {readFileSync} = await import("node:fs");
    const events = JSON.parse(readFileSync(new URL("possession.json", import.meta.url), "utf8"));
    console.log(JSON.stringify(replay(events, Number(process.argv[2] ?? 5))));
  }
}
