import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const page = readFileSync(new URL('../docs/odds-api-cost/index.html', import.meta.url), 'utf8');
const engine = page.split('<script id="model">')[1].split('</script>')[0];
const handler = page.slice(page.indexOf('function paintEdit('), page.indexOf('function resetBrokenLink('));
const free = '#schedule-v1/nba/15/6/30/1/h2h';
const paid = '#schedule-v1/nba/1/6/30/1/h2h';

function edit(hash, interval = 1, options = {}) {
  const state = {existing: true};
  const writes = [];
  const context = {
    URL, URLSearchParams, location: {hash}, interval,
    ceiling: {}, shareLink: '', paints: 0,
    history: {state, replaceState(saved, title, fragment) {
      assert.equal(saved, state);
      if (options.blocked) throw new Error('history unavailable');
      writes.push(fragment);
    }}
  };
  const script = engine + handler + `
    function paint() {
      ++paints;
      shareLink = '';
      if (interval) {
        const c = {league:'nba', sports:1, interval, hours:6, days:30, markets:['h2h'],
                   fee:'private', ceiling:20, utm_campaign:'test'};
        shareLink = 'https://example.test/?qa=1' + priceModel.scheduleHash(c);
      }
    }
    paintEdit(${options.budget ? '{target:ceiling}' : ''});
  `;
  runInNewContext(script, context, {timeout:500});
  assert.equal(context.paints, 1);
  return writes;
}

test('an edited free schedule reopens as monthly Starter and can revert to free', () => {
  assert.deepEqual(edit(free), [paid]);
  assert.deepEqual(edit(paid, 15), [free]);
  const model = runInNewContext(engine + ';priceModel', {URLSearchParams});
  const result = model.estimate(model.readSchedule(edit(free)[0]));
  assert.equal(result.usage, 10800);
  const plan = new URL(result.monthly);
  assert.equal(plan.searchParams.get('tier'), 'starter');
  assert.equal(plan.searchParams.get('billing_interval'), 'month');
  assert.equal(model.estimate(model.readSchedule(edit(paid, 15)[0])).monthly, null);
});
test('unrelated anchors, malformed links, invalid controls and private settings stay out of history', () => {
  for (const hash of ['', '#switch-cost', '#nfl-board', '#schedule', free+'?x', free+'/']) {
    assert.deepEqual(edit(hash), []);
  }
  assert.deepEqual(edit(paid), []);
  assert.deepEqual(edit(free, 0), []);
  assert.deepEqual(edit(free, 1, {budget:true}), []);
  assert.deepEqual(edit(free, 1, {blocked:true}), []);
});
test('only direct schedule controls and the four explicit action handlers call paintEdit', () => {
  assert.equal(page.split('paintEdit();').length-1, 4);
  for (const event of ['input', 'change']) {
    assert.ok(page.includes("el('controls').addEventListener('"+event+"',paintEdit)"));
  }
  assert.ok(page.includes("window.addEventListener('pageshow',paint)"));
  assert.ok(page.includes("window.addEventListener('hashchange',restore)"));
});
