import test from 'node:test';
import assert from 'node:assert/strict';
import {convert, readBoard} from '../docs/es/cuotas-futbol/market.mjs';

// Fictional fixture with intentionally shuffled outcomes and distinct clocks.
const now = Date.parse('2026-12-18T07:00:00Z');
const iso = offset => new Date(now + offset).toISOString();
const sport_key = 'soccer_epl';
const home = 'Puerto Azul', away = 'Villa Norte';
function offer(key = 'betmgm', title = 'BetMGM') {
  return {key, title, last_update: iso(-1500), markets: [
    {key: 'h2h', last_update: iso(-5000), outcomes: [
      {name: away, price: 425}, {name: home, price: -150}, {name: 'Draw', price: 300}
    ]}
  ]};
}
function event(bookmakers = [offer()]) {
  return {sport_key, id: 'a'.repeat(32), canonical_event_id: 'c'.repeat(16),
    home_team: home, away_team: away, commence_time_reported: true,
    commence_time: iso(3600000), bookmakers};
}
const board = (...events) => ({demo: true, sport_key, events_returned: events.length, events});
const read = (...events) => readBoard(board(...events), now);

test('The displayed example uses 1, X, 2 and a margin in percentage points', () => {
  const result = convert([-125, 260, 320]);
  assert.deepEqual(result.decimal, [1.8, 3.6, 4.2]);
  assert.ok(Math.abs(result.margin - 50 / 7) < 1e-12);
  assert.equal(result.margin.toFixed(2), '7.14');
});

test('American limits are inclusive, fractional returns stay exact and margins can be negative', () => {
  assert.deepEqual(convert([100, -100, 10000]).decimal, [2, 2, 101]);
  assert.deepEqual(convert([-10000, -150, 425]).decimal, [1.01, 1 + 2 / 3, 5.25]);
  assert.equal(convert([200, 200, 200]).margin, 0);
  assert.equal(convert([300, 300, 300]).margin, -25);
});

test('Reject incomplete or untyped triples without coercion', () => {
  for (const input of [null, 123, {}, [], [100, 200], [100,,200], [100, 200, 300, 400],
      new Float64Array([100, 200, 300])]) assert.throws(() => convert(input), TypeError);
  for (const bad of [0, 99, -99, 10001, -10001, 125.5, undefined, null, '+150', true, NaN, Infinity]) {
    for (let i = 0; i < 3; i++) {
      const prices = [-120, 250, 350];
      prices[i] = bad;
      assert.throws(() => convert(prices), TypeError);
    }
  }
});

test('Reorders exact labels, preserves market time, and leaves the input untouched', () => {
  const payload = board(event());
  const original = structuredClone(payload);
  const [game] = readBoard(payload, now);
  const prices = [-150, 300, 425];
  assert.deepEqual(game, {home, away, start: iso(3600000), omitted: 0, rows: [
    {key: 'betmgm', book: 'BetMGM', prices, ...convert(prices), updated: iso(-5000)}
  ]});
  assert.ok(Math.abs(game.rows[0].margin - 100 * (3 / 5 + 1 / 4 + 4 / 21 - 1)) < 1e-12);
  assert.deepEqual(payload, original);
});

test('Empty boards are valid, but broken envelopes and invalid check times fail', () => {
  assert.deepEqual(read(), []);
  for (const change of [{demo: false}, {demo: undefined}, {events_returned: 0},
      {events_returned: '1'}, {events: null}, {sport_key: 'soccer_italy_serie_a'},
      {error: 'limited'}, {status: 'in_play'}]) {
    assert.throws(() => readBoard({...board(event()), ...change}, now));
  }
  assert.throws(() => readBoard(null, now));
  assert.throws(() => read(...Array.from({length: 6}, () => event())));
  for (const time of [undefined, 'now', NaN, Infinity, -1, 1e18]) {
    assert.throws(() => readBoard(board(event()), time));
  }
});

test('Reject invalid event structures and impossible or ambiguous reported start times', () => {
  for (const bad of [null, {}, {...event(), bookmakers: null}, {...event(), id: 'n/a'}]) {
    assert.throws(() => read(bad));
  }
  for (const commence_time of ['2027-02-29T18:30:00Z', '2026-12-19T24:00:00Z',
      '2026-12-19T08:00:00+15:00', '2026-12-19T08:00:00', '2026-12-19', null]) {
    assert.throws(() => read({...event(), commence_time}));
  }
  const [game] = read({...event(), commence_time: '2026-12-18T09:00:00+01:00'});
  assert.equal(game.start, iso(3600000));
});

test('Skip started, unconfirmed, ambiguous, wrong-sport and inactive events', () => {
  for (const fields of [{commence_time: iso(0)}, {commence_time: iso(-1)},
      {commence_time_reported: false, commence_time: null}, {commence_time_reported: undefined},
      {home_team: ''}, {away_team: 'Draw'}, {home_team: 'villa NORTE'}, {event_id: 'other'},
      {sport_key: 'soccer_other'}, {sport_key: undefined}, {status: 'postponed'}, {live: true}]) {
    assert.deepEqual(read({...event(), ...fields}), []);
  }
  assert.equal(read({...event(), commence_time: iso(1)}).length, 1);
});

test('Duplicate IDs, canonical IDs and reversed same-time fixtures remove both entries', () => {
  const other = {...event(), id: 'b'.repeat(32), canonical_event_id: 'd'.repeat(16),
    commence_time: iso(86400000)};
  assert.equal(read(event(), other).length, 2);
  assert.deepEqual(read(event(), {...other, id: event().id}), []);
  assert.deepEqual(read(event(), {...other, canonical_event_id: event().canonical_event_id}), []);
  assert.deepEqual(read(event(), {...other, commence_time: event().commence_time,
    home_team: away, away_team: home}), []);
});

test('Omit both duplicates, mismatched titles and unknown sources, retaining valid neighbors', () => {
  const [game] = read(event([offer(), offer(' BetMGM '), null, offer('other', 'Other'),
    offer('caesars', 'BetMGM'), offer('draftkings', 'DraftKings')]));
  assert.equal(game.omitted, 5);
  assert.deepEqual(game.rows.map(r => r.book), ['DraftKings']);
  assert.equal(read(event([offer(), offer()]))[0].rows.length, 0);
});

test('A complete 1X2 must exist within one market at one book', () => {
  const one = offer(), two = offer('draftkings', 'DraftKings');
  one.markets[0].outcomes.pop();
  two.markets[0].outcomes.shift();
  const [game] = read(event([one, two]));
  assert.deepEqual(game.rows, []);
  assert.equal(game.omitted, 2);
});

test('Refuse duplicate markets, absent sides, mislabeled draws and invalid prices', () => {
  for (const edit of [
    b => b.markets.push(structuredClone(b.markets[0])),
    b => b.markets = null,
    (_, m) => m.key = 'draw_no_bet',
    (_, m) => m.outcomes = null,
    (_, m) => m.outcomes.push({name: 'Draw', price: 200}),
    (_, m) => m.outcomes[2] = null,
    (_, m) => m.outcomes[0].name = home,
    (_, m) => m.outcomes[1].name = 'Other',
    (_, m) => m.outcomes[2].name = 'Tie',
    (_, m) => m.outcomes[1].price = '-150',
    (_, m) => m.outcomes[1].price = 99
  ]) {
    const b = offer();
    edit(b, b.markets[0]);
    assert.equal(read(event([b]))[0].omitted, 1, edit.toString());
  }
});

for (const level of ['book', 'market', 'outcome']) {
  const sample = patch => {
    const b = offer(), m = b.markets[0];
    Object.assign({book:b, market:m, outcome:m.outcomes[0]}[level], patch);
    return read(event([b]))[0];
  };
  test(level + ' must be available, standard and consistent with its game and source', () => {
    for (const patch of [{is_suspended: true}, {withdrawn: true}, {available: false}, {status: 'settled'},
        {point: 0}, {period: '1H'}, {is_alternate: true}, {includes_overtime: true},
        {includes_penalties: true}, {draw_no_bet: true}, {is_delayed: true}, {sport_key: 'other'},
        {event_id: 'other'}, {bookmaker_key: 'other'}, {home_team: away}, {market_key: 'spreads'}]) {
      assert.equal(sample(patch).omitted, 1, JSON.stringify(patch));
    }
  });
  if (level === 'outcome') continue;
  test(level + ' clock is mandatory and must be within the last 300 seconds inclusive', () => {
    for (const last_update of [iso(-300000), iso(0), '2026-12-18T07:59:30+01:00']) {
      assert.equal(sample({last_update}).rows.length, 1);
    }
    for (const last_update of [iso(-300001), iso(1), null, undefined, '2026-12-18T06:59:00',
        '2026-11-48T06:59:00Z']) {
      assert.equal(sample({last_update}).omitted, 1);
    }
    for (const patch of [{stale_seconds: -1}, {stale_seconds: 301}, {stale_seconds: '1'},
        {last_update_ms: now + 1}, {last_update_ms: now - 100000}]) {
      assert.equal(sample(patch).omitted, 1);
    }
    assert.equal(sample({last_update: iso(-5000), last_update_ms: now - 4567, stale_seconds: 5}).rows.length, 1);
  });
}
