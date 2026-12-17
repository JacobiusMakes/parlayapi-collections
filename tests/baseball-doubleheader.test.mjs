import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const file = path => readFileSync(new URL('../docs/baseball-doubleheader/'+path, import.meta.url),'utf8');
const html = file('index.html');
const target = id => new URL(html.match(new RegExp('<a id="'+id+'"[^>]*href="([^"]+)"'))[1].replaceAll('&amp;', '&'));

test('both baseball games collide only when game IDs are ignored',()=>{
  const [fields,...lines]=file('doubleheader.csv').trim().split(/\r?\n/);
  assert.equal(fields,'game_id,game_date,away,home,away_runs,home_runs');
  const data=lines.map(s=>s.split(','));
  const js=JSON.parse(html.match(/const games=(\[[\s\S]*?\]);/)[1].replaceAll("'",'"'));
  assert.deepEqual(js.map(row=>row.map(String)),data);
  assert.equal(new Set(data.map(g=>g.slice(1,4).join(','))).size,1);
  assert.equal(new Set(data.map(g=>g[0])).size,2);
  assert.deepEqual(data.map(g=>+g[4]>+g[5]),[true,false]);
});

test('the visible Python code is the downloadable script',()=>{
  const code=html.match(/<code id="python">([\s\S]*?)<\/code>/)[1];
  assert.equal(code.replaceAll('&quot;','"').replaceAll('&#x27;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')+'\n',file('import_games.py'));
  assert.ok(html.includes('href="import_games.py"'));
  assert.ok(html.includes('href="doubleheader.csv"'));
  assert.ok(html.includes('<link rel="canonical" href="https://jacobiusmakes.github.io/parlayapi-collections/baseball-doubleheader/">'));
});

test('free MLB project and monthly choice use distinct, stable signup labels',()=>{
  const next='/playground?sport=baseball_mlb&markets=h2h&interval=15&hours=6&days=30&live=0#project';
  assert.equal(target('adjust').href,'https://parlay-api.com'+next.replace('interval=15','interval=1'));
  for (const [key,args] of [['free',{next,utm_content:'mlb_project'}],['paid',{tier:'starter',billing_interval:'month',utm_content:'monthly_starter'}]]){
    const url=target(key);
    assert.equal(url.origin+url.pathname,'https://parlay-api.com/signup');
    assert.deepEqual(Object.fromEntries(url.searchParams),{...args,utm_source:'github_pages',utm_medium:'developer_tool',utm_campaign:'baseball_doubleheader'});
    assert.equal(url.searchParams.size,3+Object.keys(args).length);
  }
});
