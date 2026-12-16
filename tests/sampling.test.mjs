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
