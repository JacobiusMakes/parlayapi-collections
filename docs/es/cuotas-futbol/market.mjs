// Triple 1 / X / 2 de una sola casa. El margen usa las cuotas sin redondear.
const validPrice = n => Number.isInteger(n) && Math.abs(n) >= 100 && Math.abs(n) <= 10000;

export function convert(prices) {
  if (!Array.isArray(prices) || prices.length !== 3 ||
      ![0, 1, 2].every(i => Object.hasOwn(prices, i) && validPrice(prices[i]))) {
    throw new TypeError('Indica tres cuotas americanas enteras de ±100 a ±10000.');
  }
  const decimal = prices.map(n => n > 0 ? 1 + n / 100 : 1 + 100 / -n);
  const sum = decimal.reduce((total, price) => total + 1 / price, 0);
  return {decimal, margin: 100 * (sum - 1)};
}

// El mismo grupo de casas del ejemplo NBA. Solo se muestra el nombre público
// si coincide con el identificador. No se mezclan bolsas y casas de apuestas.
const books = new Map([
  ['bet365', 'bet365'], ['betmgm', 'BetMGM'], ['betrivers', 'BetRivers'],
  ['caesars', 'Caesars'], ['draftkings', 'DraftKings'], ['fanatics', 'Fanatics'],
  ['fanduel', 'FanDuel'], ['hardrock', 'Hard Rock Bet'], ['parx', 'Parx Casino'],
  ['betonline', 'BetOnline'], ['bovada', 'Bovada']
]);
const sport = 'soccer_epl';
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const text = s => typeof s === 'string' && s.trim() !== '' && s === s.trim() && !/[\x00-\x1f\x7f]/u.test(s);
const normalize = s => s.trim().toLowerCase().replace(/\s+/gu, ' ');

// Comprueba el calendario antes de aplicar el huso horario. Date.parse por sí
// solo acepta fechas como el 30 de febrero.
function clock(value) {
  if (typeof value !== 'string') return NaN;
  const parts = /^(\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)(?:\.\d{1,6})?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.exec(value);
  if (!parts) return NaN;
  const wall = Date.parse(parts[1] + 'Z');
  if (!Number.isFinite(wall) || new Date(wall).toISOString().slice(0, 19) !== parts[1]) return NaN;
  return Date.parse(value);
}

const flags = ('suspended is_suspended withdrawn inactive locked is_locked removed closed is_closed ' +
  'stale is_stale delayed is_delayed estimated is_estimate synthetic cancelled canceled completed ' +
  'live in_play is_live is_live_only draw_no_bet is_alternate includes_overtime includes_extra_time includes_penalties').split(' ');
const terms = ('period period_key line point handicap player scope market_scope market_type ' +
  'settlement_type regulation overtime').split(' ');
const positive = ['active', 'is_active', 'available', 'is_available', 'is_open', 'regulation_only'];
const statuses = ['scheduled', 'open', 'upcoming', 'pregame', 'active'];

function open(row) {
  return object(row) && !row.error &&
    (!('sport_key' in row) || row.sport_key === sport) &&
    (!('status' in row) || statuses.includes(row.status)) &&
    !flags.some(k => row[k]) && terms.every(k => row[k] == null) &&
    positive.every(k => !(k in row) || row[k] === true);
}

function fresh(row, now) {
  const time = clock(row.last_update);
  if (!(time <= now && now - time <= 300000)) return false;
  if ('stale_seconds' in row && !(Number.isFinite(row.stale_seconds) &&
      row.stale_seconds >= 0 && row.stale_seconds <= 300)) return false;
  // El formato de la muestra también puede incluir milisegundos de la misma marca.
  if ('last_update_ms' in row) {
    const ms = row.last_update_ms;
    if (!Number.isSafeInteger(ms) || ms > now || now - ms > 300000 ||
        Math.floor(ms / 1000) !== Math.floor(time / 1000)) return false;
  }
  return true;
}

// Los identificadores anidados son opcionales, pero han de concordar.
function belongs(row, event, book) {
  return open(row) && (!('event_id' in row) || row.event_id === event.id) &&
    (!('canonical_event_id' in row) || row.canonical_event_id === event.canonical_event_id) &&
    (!('bookmaker_key' in row) || row.bookmaker_key === book.key) &&
    (!('market_key' in row) || row.market_key === 'h2h') &&
    ['home_team', 'away_team'].every(k => !(k in row) || row[k] === event[k]);
}

function triple(book, event, now) {
  if (!belongs(book, event, book) || !books.has(book.key) || books.get(book.key) !== book.title ||
      !fresh(book, now) || !Array.isArray(book.markets)) return null;
  const markets = book.markets.filter(m => m?.key === 'h2h');
  const market = markets[0];
  if (markets.length !== 1 || !belongs(market, event, book) || !fresh(market, now) ||
      !Array.isArray(market.outcomes) || market.outcomes.length !== 3) return null;
  const sides = new Map();
  for (const side of market.outcomes) {
    if (!belongs(side, event, book) || !validPrice(side.price) || sides.has(side.name)) return null;
    sides.set(side.name, side.price);
  }
  const prices = [event.home_team, 'Draw', event.away_team].map(name => sides.get(name));
  if (!prices.every(validPrice)) return null;
  return {key: book.key, book: book.title, prices, ...convert(prices),
          updated: new Date(clock(market.last_update)).toISOString()};
}

function fixture(event) {
  if (!object(event) || !Array.isArray(event.bookmakers) || !text(event.id) ||
      !/^[a-f0-9]{32}$/.test(event.id)) throw new Error('Partido sin identificar.');
  const {home_team: home, away_team: away, canonical_event_id: canonical} = event;
  if (!open(event) || ('event_id' in event && event.event_id !== event.id) ||
      event.sport_key !== sport || event.commence_time_reported !== true ||
      !text(home) || !text(away) || new Set([normalize(home), normalize(away), 'draw']).size !== 3 ||
      (canonical != null && !text(canonical))) return null;
  const start = clock(event.commence_time);
  if (!Number.isFinite(start)) throw new Error('Hora de inicio inválida.');
  const teams = [normalize(home), normalize(away)].sort();
  return {event, start, identity: JSON.stringify([start, ...teams])};
}

// Muestra pública de hasta cinco partidos. No hace llamadas ni completa
// resultados ausentes con precios de otra casa.
export function readBoard(payload, nowMs) {
  if (!Number.isSafeInteger(nowMs) || nowMs <= 0 || !Number.isFinite(new Date(nowMs).getTime()) ||
      !open(payload) || payload.demo !== true || payload.sport_key !== sport ||
      !Array.isArray(payload.events) || payload.events.length > 5 ||
      payload.events_returned !== payload.events.length) {
    throw new Error('Muestra de la Premier League inválida.');
  }
  const fixtures = Array.from(payload.events, fixture);
  const games = [];
  for (const match of fixtures) {
    if (!match || match.start <= nowMs) continue;
    const {event, start, identity} = match;
    const repeated = payload.events.some((other, i) => fixtures[i] !== match &&
      (other.id === event.id || (event.canonical_event_id && other.canonical_event_id === event.canonical_event_id) ||
       fixtures[i]?.identity === identity));
    if (repeated) continue;
    const counts = new Map();
    for (const book of event.bookmakers) {
      if (typeof book?.key !== 'string') continue;
      const key = normalize(book.key);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    const rows = [];
    for (const book of event.bookmakers) {
      if (counts.get(book?.key) !== 1) continue;
      const row = triple(book, event, nowMs);
      if (row) rows.push(row);
    }
    games.push({home: event.home_team, away: event.away_team, start: new Date(start).toISOString(),
                rows, omitted: event.bookmakers.length - rows.length});
  }
  return games;
}
