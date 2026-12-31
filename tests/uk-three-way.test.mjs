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

test('UK readers can edit either matchday schedule without starting a different plan', () => {
  const html = readFileSync(new URL('index.html', dir), 'utf8');
  const section = html.split('<section id="uk"')[1].split('</section>')[0];
  const schedules = [...section.matchAll(/<li>(.*?)<\/li>/gs)].filter(m => m[1].includes('epl_uk_books'));
  assert.equal(schedules.length, 2);
  for (const [index, seconds] of [60, 10].entries()) {
    const row = schedules[index][1];
    const links = [...row.matchAll(/href="([^"]+)"/g)].map(m => new URL(m[1].replaceAll('&amp;', '&')));
    const [signup, edit] = links;
    assert.equal(links.length, 2);
    assert.equal(signup.origin + signup.pathname, 'https://parlay-api.com/signup');
    assert.equal(signup.searchParams.get('utm_campaign'), 'epl_uk_books');
    assert.equal(signup.searchParams.get('utm_content'), seconds === 60 ? 'free_60' : 'starter_10');
    assert.equal(signup.searchParams.get('tier'), seconds === 60 ? null : 'starter');
    assert.equal(edit.origin + edit.pathname, 'https://parlay-api.com/cost');
    assert.deepEqual(Object.fromEntries(edit.searchParams), {
      sports:'1', markets:'1', regions:'1', live:'0', hours:'2', days:'8', every:String(seconds)
    });
    assert.ok(row.includes((8 * 2 * 3600 / seconds).toLocaleString('en-GB') + ' credits'));
  }
});
