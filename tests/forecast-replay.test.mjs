import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const page = readFileSync(new URL('../docs/nfl-forecast-replay/index.html', import.meta.url), 'utf8');
const script = page.match(/<script id="grade">([\s\S]*?)<\/script>/);
assert.ok(script, 'missing standalone grading script');
const grade = runInNewContext(script[1] + '\ngrade', {});
const group = (n, signed, absolute, above, below, exact) => ({n, signed, absolute, above, below, exact});
const empty = group(0, null, null, 0, 0, 0);

test('grade final minus forecast and split total moves at exactly two points', () => {
  const rows = [
    'a,50.5,54,40.5,42.5',
    'b,10,4,44,42',
    'c,0,0,42,42',
    'd,-2,2,43,44.5',
    'e,0.5,-1,44.5,43',
    'f,20,22,43,',
    'g,12,10,,45',
    'h,,6,40,45',
    'i,5,,46,41',
  ];
  const expected = {
    all: group(7, 0, 19/7, 3, 3, 1),
    up: group(1, 3.5, 3.5, 1, 0, 0),
    down: group(1, -6, 6, 0, 1, 0),
    flat: group(1, 0, 0, 0, 0, 1),
    small: group(2, 1.25, 2.75, 1, 1, 0),
    unpaired: group(2, 0, 2, 1, 1, 0),
    missing: 2,
  };
  for (const delimiter of [',', '\t']) {
    const input = rows.join('\r\n').replaceAll(',', delimiter);
    assert.deepEqual(structuredClone(grade(input)), expected);
  }
});

test('three-column rows keep opaque IDs and ignore blank lines without losing empty cells', () => {
  const result = structuredClone(grade('\n01\t0\t-3\r\n\r\n1\t0\t0\nA\t9\t\nB\t\t\n'));
  const scored = group(2, -1.5, 1.5, 0, 1, 1);
  assert.deepEqual(result, {all: scored, up: empty, down: empty, flat: empty, small: empty,
    unpaired: scored, missing: 2});
});

test('reject empty input, malformed rows, headers and duplicate or blank IDs', () => {
  for (const text of ['', '   \n', 'x,1', 'x,1,2,3', 'x,1,2,3,4,5', 'id,forecast,actual',
    '  ,1,2', 'x,1,2\n x ,3,4', 'x,,1\nx,2,3']) {
    assert.throws(() => grade(text), JSON.stringify(text));
  }
});

test('reject invalid numeric values in each column and nonpositive game totals', () => {
  for (const value of ['1e2', 'true', 'NaN', 'Infinity', '9yd']) {
    for (const column of [1, 2, 3, 4]) {
      const row = ['x', '5', '7', '41', '43'];
      row[column] = value;
      assert.throws(() => grade(row.join(',')), row.join(','));
    }
  }
  for (const totals of ['0,44', '42,0', '-1,42', '42,-1']) {
    assert.throws(() => grade('x,1,2,' + totals), totals);
  }
});
