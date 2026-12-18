import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = path => readFileSync(new URL('../docs/' + path + '/index.html', import.meta.url), 'utf8');
const page = read('odds-api-cost');
const model = page.split('<script id="model">')[1].split('</script>')[0];
const {readSchedule, exercise, estimate} = runInNewContext(model + ';priceModel', {URLSearchParams});
const samples = [
  ['1/12/30/3/h2h-spreads-totals', 'point-spreads', 194400, 'Business'],
  ['5/4/12/1/h2h', 'sampling', 576, 'Free'],
  ['1/6/30/1/h2h', 'forecast-scoring', 10800, 'Starter'],
  ['15/6/30/1/h2h', 'team-records', 720, 'Free']
];
for (const [spec,slug,cost,plan] of samples) {
  test('the example links back to the exact schedule for ' + slug, () => {
    const hash = '#schedule-v1/nba/' + spec;
    const c = readSchedule(hash);
    assert.equal(exercise(c).slug, slug);
    assert.ok(read('odds-lab/' + slug).includes('odds-api-cost/' + hash + '"'));
    assert.equal(estimate(c).usage,cost);
    assert.equal(estimate(c).a[2],plan);
    assert.equal(exercise({...c, hours:c.hours+1}), null);
    assert.equal(exercise({...c, league:'nfl'}), null);
  });
}
test('edits clear the old example before validation, without a third-party destination', () => {
  const paint = page.split('function paint(){')[1].split('function paintEdit(')[0];
  const clear = paint.indexOf("el('exercise').removeAttribute('href')");
  assert.ok(clear > 0 && clear < paint.indexOf('const c=choice()'));
  assert.match(paint,/https:\/\/jacobiusmakes\.github\.io\/parlayapi-collections\/odds-lab\/'\+example\.slug/);
  assert.match(page,/<p id="worked" hidden>/);
  assert.match(page,/<a id="exercise" target="_blank" rel="noopener noreferrer">/);
});
