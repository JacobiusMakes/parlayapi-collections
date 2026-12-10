export const sport = 'basketball_nba';
export const endpoint = 'https://parlay-api.com/v1/try/basketball_nba/odds';
export const source = 'fanduel';

const named = value => typeof value === 'string' && value.trim().length > 0;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const american = value => Number.isSafeInteger(value) && Math.abs(value) >= 100;

function checkEvent(event) {
  const result = {
    id: event.id,
    home: event.home_team,
    away: event.away_team,
    state: 'unknown',
    detail: 'Bookmaker list is missing or ambiguous.',
    home_price: null,
    away_price: null,
    market_last_update: null
  };
  const books = event.bookmakers;
  if (!Array.isArray(books) || !books.every(book => object(book) && named(book.key))) return result;
  const matching = books.filter(book => book.key === source);
  if (!matching.length) return {...result, state: 'absent', detail: 'No fanduel key in this event.'};
  if (matching.length !== 1) return {...result, detail: 'Multiple fanduel entries.'};
  const markets = matching[0].markets;
  if (!Array.isArray(markets) || !markets.every(market => object(market) && named(market.key))) {
    return {...result, detail: 'FanDuel market list could not be read.'};
  }
  const lines = markets.filter(market => market.key === 'h2h');
  if (!lines.length) return {...result, state:'incomplete', detail:'FanDuel listed without an h2h market.'};
  if (lines.length !== 1) return {...result, detail:'Multiple FanDuel h2h markets.'};
  const market = lines[0];
  const outcomes = market.outcomes;
  if (!Array.isArray(outcomes)) return {...result, detail:'FanDuel outcomes could not be read.'};
  if (outcomes.length !== 2 || !outcomes.every(o => object(o) && named(o.name) && american(o.price))) {
    return {...result, state:'incomplete', detail:'Expected two named outcomes with integer American prices.'};
  }
  const home = outcomes.find(o => o.name === event.home_team);
  const away = outcomes.find(o => o.name === event.away_team);
  if (!home || !away) return {...result, state:'incomplete', detail:'Outcomes do not identify both teams.'};
  return {...result, state:'pair', detail:'Both team prices in the same FanDuel h2h market.',
    home_price:home.price, away_price:away.price,
    market_last_update:named(market.last_update) ? market.last_update : null};
}

export function inspect(board) {
  if (!object(board) || board.sport_key !== sport || !Array.isArray(board.events) ||
      board.events.length > 5 || ('events_returned' in board && board.events_returned !== board.events.length)) {
    throw new Error('Unexpected NBA preview envelope. The result is unknown.');
  }
  const ids = new Set();
  const rows = board.events.map(event => {
    if (!object(event) || event.sport_key !== sport || !named(event.id) || ids.has(event.id) ||
        !named(event.home_team) || !named(event.away_team) ||
        event.home_team.trim().toLowerCase() === event.away_team.trim().toLowerCase()) {
      throw new Error('Unidentified, duplicate or mismatched event. The result is unknown.');
    }
    ids.add(event.id);
    return checkEvent(event);
  });
  return {sport_key:sport, bookmaker_key:source, returned_events:rows.length,
    events_with_pairs:rows.filter(r => r.state === 'pair').length, rows};
}
