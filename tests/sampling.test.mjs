import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sample, starts} from '../docs/odds-stream-timing/polling.mjs';

test('each whole-second start observes only the checks in one minute', () => {
  for (const interval of [5, 15, 60]) {
    const hits = new Set();
    for (let offset = 0; offset < interval; offset++) {
      const rows = sample(interval, offset);
      assert.equal(rows.length, 60 / interval);
      const expected = [];
      let price = -115;
      for (let at = 0; at < 60; at++) {
        if (at === 19) price = 105;
        if (at === 27) price = -115;
        if (at % interval !== offset) continue;
        expected.push({at, price});
        if (price === 105) hits.add(offset);
      }
      assert.deepEqual(rows, expected);
    }
    assert.deepEqual(starts(interval), [...hits]);
    assert.equal(hits.size, Math.min(interval, 8));
  }
});

test('moving checks changes what is visible, including both boundary seconds', () => {
  assert.deepEqual(sample(15, 0).map(r => r.price), [-115, -115, -115, -115]);
  assert.deepEqual(sample(15, 4)[1], {at: 19, price: 105});
  assert.deepEqual(sample(15, 11)[1], {at: 26, price: 105});
  assert.deepEqual(sample(15, 12)[1], {at: 27, price: -115});
  assert.deepEqual(sample(5, 0).filter(r => r.price === 105).map(r => r.at), [20, 25]);
});

test('only supported intervals and valid starts are accepted', () => {
  for (const step of [0, -1, 3, 15.5, '15', Infinity, null]) {
    assert.throws(() => starts(step), RangeError);
  }
  for (const offset of [-1, 5, 0.2, '0', NaN, null]) {
    assert.throws(() => sample(5, offset), RangeError);
  }
});

test('the static example matches the default schedule and links to both options', () => {
  const read = file => readFileSync(new URL('../docs/' + file, import.meta.url), 'utf8');
  const html = read('odds-stream-timing/index.html');
  const chart = html.split('<g id="checks">')[1].split('</g>')[0];
  const marks = [...chart.matchAll(/cx="([0-9.]+)%"/g)].map(m => Number(m[1]) * 0.6);
  assert.deepEqual(marks, sample(15, 0).map(r => r.at));
  assert.ok(html.includes('All 4 checks missed +105.'));
  assert.ok(html.includes('href="#access"'));
  assert.ok(html.includes('href="../odds-api-cost/?league=nba"'));
  assert.ok(read('odds-api-cost/index.html').includes('href="../odds-stream-timing/#polling"'));
});

test('the two monthly budgets count checks in each selected window even when a move is missed', async () => {
  const {windowBudget} = await import('../docs/odds-stream-timing/polling.mjs');
  const expected = [
    [60, 30, 600, 'Free', 1000, 0], [60, 240, 4800, 'Starter', 20000, 5],
    [15, 30, 2400, 'Starter', 20000, 5], [15, 240, 19200, 'Starter', 20000, 5],
    [5, 30, 7200, 'Starter', 20000, 5], [5, 240, 57600, 'Pro', 100000, 20],
  ];
  const tags = new Set();
  for (const [every, minutes, total, plan, cap, dollars] of expected) {
    const b = windowBudget(every, minutes);
    assert.deepEqual([b.total, b.plan, b.cap, b.dollars], [total, plan, cap, dollars]);
    for (let first = 0; first < every; first++) {
      assert.equal(b.total, sample(every, first).length * minutes * 20);
    }
    const url = new URL(b.href);
    assert.equal(url.origin + url.pathname, 'https://parlay-api.com/signup');
    const q = url.searchParams;
    assert.equal(q.get('tier'), dollars ? plan.toLowerCase() : null);
    assert.equal(q.get('billing_interval'), dollars ? 'month' : null);
    assert.equal(q.get('utm_campaign'), 'nba_poll_window');
    tags.add(q.get('utm_content'));
  }
  assert.equal(tags.size, 6);
  for (const [s, m] of [[0, 30], [5, 60], [15, -1], ['15', 30], [30, 240]]) {
    assert.throws(() => windowBudget(s, m), RangeError);
  }
});

test('script-free visitors see the matching 15-second signup choices', async () => {
  const {windowBudget} = await import('../docs/odds-stream-timing/polling.mjs');
  const html = readFileSync(new URL('../docs/odds-stream-timing/index.html', import.meta.url), 'utf8');
  for (const minutes of [30, 240]) {
    const result = windowBudget(15, minutes);
    assert.ok(html.includes('href="' + result.href.replaceAll('&', '&amp;') + '"'));
    assert.ok(html.includes(result.total.toLocaleString('en-US') + ' credits'));
  }
});
