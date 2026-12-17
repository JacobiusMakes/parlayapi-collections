import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = name => readFileSync(new URL('../docs/'+name+'/index.html',import.meta.url),'utf8');
const page = read('odds-api-cost');
test('NFL guide hands props off to a distinct keyless example and a keyed check',()=>{
  assert.ok(read('nfl-odds-api').includes('href="../odds-api-cost/#nfl-props"'));
  const section = page.match(/<section class="panel" id="nfl-props"[^]*?<\/section>/)[0];
  assert.match(section,/1,536 requests/);
  assert.ok(section.includes('href="https://parlay-api.com/v1/sandbox/sports/americanfootball_nfl/props?markets=player_pass_yds"'));
  assert.ok(section.includes('GET /v1/sports/americanfootball_nfl/props/coverage'));
  assert.doesNotMatch(section,/h2h|tier=|next=/);
  const signup = new URL(section.match(/href="(https:\/\/parlay-api.com\/signup[^"]+)"/)[1].replaceAll('&amp;','&'));
  assert.equal(signup.searchParams.get('utm_campaign'),'nfl_passing_yards');
});
test('NFL prop requests count each page independently of the league board',()=>{
  const code = page.slice(page.indexOf('function countPropRequests()'),page.indexOf("el('prop-controls').addEventListener"));
  for(const queries of [1,4]) for(const pages of [1,2,3]) {
    const fields={'prop-queries':{value:String(queries)},'prop-pages':{value:String(pages)},'prop-total':{}};
    runInNewContext(code+'countPropRequests()', {el:id=>fields[id],fmt:n=>n.toLocaleString('en-US')});
    assert.ok(fields['prop-total'].textContent.endsWith((384*queries*pages).toLocaleString('en-US')+' requests'));
  }
});
