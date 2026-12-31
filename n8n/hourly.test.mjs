import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const workflow = JSON.parse(readFileSync(new URL('./odds-to-sheet-or-message-hourly.json', import.meta.url)));
const step = name => workflow.nodes.find(n => n.name === name);
const source = step('Best price per side').parameters.jsCode;
const run = new Function('$input', 'Date', source);
const now = Date.parse('2026-12-26T17:00:00Z');
class Clock extends Date { static now() { return now; } }
const fresh = '2026-12-26T16:59:00Z';
function book(key, time, price = 110, away = -120) {
  return { key, last_update: time, markets: [{key: 'h2h', outcomes: [
    {name: 'Owls', price}, {name: 'Stars', price: away},
  ]}] };
}
const game = (...books) => ({
  commence_time: '2026-12-26T18:00:00Z', home_team: 'Owls', away_team: 'Stars', bookmakers: books,
});
const score = (...games) => run({ all: () => games.map(json => ({json})) }, Clock).map(item => item.json);

test('one inactive hourly US NBA request with no embedded credentials or automatic retry', () => {
  assert.equal(workflow.active, false);
  assert.deepEqual(workflow.nodes.filter(n => n.credentials || n.retryOnFail), []);
  assert.deepEqual(step('Every hour').parameters.rule.interval, [{field:'hours', hoursInterval:1}]);
  const http = step('Get NBA moneylines').parameters;
  assert.equal(http.url, 'https://parlay-api.com/v1/sports/basketball_nba/odds');
  assert.equal(http.options.redirect.redirect.followRedirects, false);
  assert.deepEqual(Object.fromEntries(http.queryParameters.parameters.map(p => [p.name,p.value])),
    {regions:'us', markets:'h2h', oddsFormat:'american'});
});

test('manual test only until the operator connects a timer and verifies a private destination', () => {
  const timer = step('Every hour');
  const manual = step('Test once');
  assert.equal(timer.type, 'n8n-nodes-base.scheduleTrigger');
  assert.equal(timer.disabled, true);
  assert.equal(workflow.connections[timer.name], undefined);
  assert.equal(manual.type, 'n8n-nodes-base.manualTrigger');
  assert.ok(!manual.disabled);
  assert.deepEqual(workflow.connections[manual.name].main, [
    [{ node: 'Get NBA moneylines', type: 'main', index: 0 }],
  ]);
  assert.equal(step('Connect your sheet or message here').type, 'n8n-nodes-base.noOp');
  assert.deepEqual(workflow.pinData, {});
  assert.deepEqual(workflow.settings, {
    executionOrder: 'v1', saveDataSuccessExecution: 'none', saveDataErrorExecution: 'none',
    saveManualExecutions: false, saveExecutionProgress: false,
  });
});

for (const time of [null, undefined, '', 'invalid', '2026-12-26T16:59:59',
  '2026-12-26T17:00:01Z', '2026-12-26T16:44:59Z', '2026-12-26T16:59:00+15:00']) {
  test('ignore an unusable book clock ' + String(time), () => {
    const [row] = score(game(book('unknown', time, 210), book('valid', fresh)));
    assert.equal(row.home_book, 'valid');
    assert.equal(row.books_compared, 1);
    assert.equal(row.home_price_read_at, fresh);
  });
}
test('accept the inclusive cutoff in a different time zone', () => {
  const [row] = score(game(book('north', '2026-12-26T11:45:00-05:00')));
  assert.equal(row.home_price, 110);
  assert.equal(row.away_price, -120);
});
test('an unknown or elapsed start cannot establish a scheduled future game', () => {
  for (const commence_time of ['2026-12-26T17:00:00Z', '2026-12-26T18:00:00', '2027-02-29T19:00:00Z']) {
    assert.deepEqual(score({...game(book('a',fresh)),commence_time}), []);
  }
});
test('require two different teams and an identified book', () => {
  const g = game(book('a', fresh));
  assert.deepEqual(score({...g, away_team:'Owls'}, game(book(' ',fresh)),
    {...g, home_team:null}, {...g, away_team:null}), []);
});
test('discard invalid American prices and preserve the first even-money tie', () => {
  for (const price of [NaN, Infinity, 0, 1.95, 99, -20, null]) {
    assert.deepEqual(score(game(book('bad',fresh,price))), []);
  }
  const [row] = score(game(book('first',fresh,-100),book('second',fresh,100)));
  assert.equal(row.home_book,'first');
});
test('a missing quote never erases another game and a stale book cannot win', () => {
  const [row] = score(game(book('unknown','bad')),game(book('north',fresh,110,-120),
    book('south',fresh,105,-108),book('old','2026-12-26T16:35:00Z',160,-100)));
  assert.equal(row.message,'Stars at Owls: Stars -108 at south, Owls +110 at north');
  assert.equal(row.books_compared,2);
});
