// Private dashboards only. One reader, identical league query, one refresh.
// Pass the events for that query, never share a cache across accounts.
export async function refresh(ids, readLeagueBoard) {
  if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string' || !id.trim())) {
    throw new Error('Expected nonempty game IDs');
  }
  if (!ids.length) return [];
  const board = await readLeagueBoard();
  if (!Array.isArray(board?.events)) throw new Error("Invalid board");
  const byID = new Map();
  for (const game of board.events) {
    if (typeof game?.id !== 'string' || !game.id.trim() || byID.has(game.id)) throw new Error("Invalid or duplicate game ID");
    byID.set(game.id,game);
  }
  return ids.map(id => byID.get(id) ?? null);
}

// A deterministic fixture for browsers and Node. No fetch or real odds.
export async function demo(scenario) {
  if (!['full', 'missing', 'duplicate'].includes(scenario)) throw Error('Unknown scenario');
  const ids = Array.from({ length: 12 }, (_, i) => 'game-' + (i + 1));
  const events = ids.map(id => ({ id })).reverse();
  if (scenario === 'missing') events.splice(events.findIndex(x => x.id === 'game-7'), 1);
  if (scenario === 'duplicate') events.push({ id: 'game-7' });
  let reads = 0;
  async function readBoard() { reads++; return {events}; }
  const perCard = await Promise.all(ids.map(async id =>
    (await readBoard()).events.find(row => row.id === id) ?? null));
  const repeated = reads;
  reads = 0;
  const shared = await refresh(ids, readBoard);
  if (shared.some((v, i) => v?.id !== perCard[i]?.id)) throw Error('Mismatch');
  return { ids, matched: shared.map(x => x?.id ?? null), repeated, reads };
}
