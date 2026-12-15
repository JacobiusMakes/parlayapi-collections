import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const files = ['odds-api-cost/index.html', 'archive-check/reader.js'];
// Read through the outer closing brace, including the error guard.
const handlers = files.map((path, i) => {
  const source = readFileSync(new URL('../docs/' + path, import.meta.url), 'utf8');
  assert.match(source,/href\s*=\s*monthlyEntry\(/);
  const indent = i ? '' : '  ';
  const start = source.indexOf('function monthlyEntry(href)');
  const end = source.indexOf('\n' + indent + '}',start);
  return source.slice(start, end + indent.length + 2).split('\n').map(x=>x.trim()).join('\n');
});
const google='https://www.google.com/';
const trial='https://jacobiusmakes.github.io/awesome-sports-betting-data/compare-odds-feeds/';
const base='https://parlay-api.com/signup?tier=pro&billing_interval=month&utm_source=github_pages&utm_medium=api_reference&utm_campaign=archive_plan_fit&utm_content=monthly_pro';
function run(from, href=base, hasNote=true) {
  const document = {referrer:from,getElementById:id => id === 'plan-source-note' && hasNote};
  return vm.runInNewContext('('+handlers[0]+')(href)', {href,URL,document}, {timeout:500});
}
test('Both plan links use the same rule and display the disclosure', () => {
  assert.equal(handlers[0],handlers[1]);
  for (const path of ['odds-api-cost','archive-check']) {
    assert.match(readFileSync(new URL('../docs/'+path+'/index.html',import.meta.url),'utf8'),/id="plan-source-note"/);
  }
});
test('Only a fixed entry label is passed on all five monthly choices', () => {
  for (const [source, tag] of [[google,'gref_'],[google+'search?q=SENSITIVE','gref_'],[trial+'?id=SENSITIVE','trial_']]) {
    for (const tier of ['starter','pro','business','enterprise','scale']) {
      const url=base.replaceAll('pro',tier);
      assert.equal(run(source,url),url.replace('monthly_',tag+'monthly_'));
    }
  }
});
test('Unrecognized or absent referrers and mixed cached versions stay on the original link', () => {
  for (const source of ['', 'invalid', 'https://www.google.com.example.org/', 'http://www.google.com/',
    'https://www.google.com:81/', google+'maps', 'https://name@www.google.com/',trial+'wrong',trial.replace('io/', 'io.example.org/'),
    'https://jacobiusmakes.github.io/', 'https://parlay-api.com/signup?via=google']) {
    assert.equal(run(source), base);
  }
  assert.equal(run(google,base,false),base);
});
test('No decoration on free, inconsistent or already labeled actions', () => {
  for (const url of [null,'',base.replace('month&','year&'),base.replace('monthly_pro','monthly_scale'),base.replace('monthly_pro','trial_monthly_pro'),base.replace('/signup','/login'),base.replace('parlay-api.com','example.org')]) assert.equal(run(google,url),url);
});
