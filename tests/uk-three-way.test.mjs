import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const dir = new URL('../docs/soccer-draw/', import.meta.url);
const event = JSON.parse(readFileSync(new URL('fictional-match.json', dir)));
const [north, south] = event.bookmakers;
const filter = fileURLToPath(new URL('three-way.jq', dir));
const available = spawnSync('jq', ['--version']).status === 0;
function report(...bookmakers) {
  const result = spawnSync('jq', ['-f', filter], {
    input: JSON.stringify({...event, bookmakers}), encoding: 'utf8'
  });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}
function draw(book, price) {
  const changed = structuredClone(book);
  const rows = changed.markets[0].outcomes;
  const found = rows.find(row => row.name === 'Draw');
  if (found) found.price = price;
  else rows.push({name:'Draw', price});
  return changed;
}
test('duplicate source never establishes a second quote', {skip: !available}, () => {
  const reordered = structuredClone(north);
  reordered.markets[0].outcomes.reverse();
  assert.deepEqual(report(north, reordered, north), report(north));
  assert.equal(report(north, north, south).filter(b => !b.issues.length).length, 1);
});
test('do not silently pick the nicer of two conflicting prices', {skip: !available}, () => {
  const revised = draw(north, 245);
  const a = report(north, revised);
  assert.deepEqual(a, report(revised, north));
  assert.equal(a.length, 1);
  assert.match(a[0].issues[0], /Conflicting/);
  assert.ok(a[0].quotes.every(q => q.issue === 'conflict' && !('price' in q)));
});
test('keep different book keys even when all prices agree', {skip: !available}, () => {
  assert.equal(report(north, {...north, key:'East'}).filter(b => !b.issues.length).length, 2);
  assert.equal(report(north, draw(south, 250)).filter(b => !b.issues.length).length, 2);
  assert.equal(report().length, 0);
});
