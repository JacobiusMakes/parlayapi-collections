import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const page=readFileSync(new URL('../docs/odds-api-cost/index.html',import.meta.url),'utf8');
const engine=page.split('<script id="model">')[1].split('</script>')[0];
const {estimate}=runInNewContext(engine+';priceModel',{URLSearchParams});
const standard={sports:1,days:30,hours:6,interval:1,markets:['h2h']};
const all=['h2h','spreads','totals'];
for(const [cfg,cost,p,q] of [
  [{interval:15,days:8},192,0,0],
  [{days:25,hours:20,interval:60},500,0,0],
  [{days:25,hours:21,interval:60},525,0,30],
  [{days:25,hours:20,interval:60,sports:2},1000,0,30],
  [{days:25,hours:21,interval:60,sports:2},1050,5,30],
  [{},10800,5,30],
  [{markets:['h2h','spreads']},21600,20,59],
  [{markets:all,hours:24},129600,40,119],
  [{markets:all,hours:24,sports:10},1296000,100,119],
  [{markets:all,hours:24,sports:50,days:31},6696000,200,249]
]) test('budget for '+cost,()=>{
  const input={...standard,...cfg},r=estimate(input);
  assert.equal(r.usage,cost);
  assert.equal(r.calls,cost/input.markets.length);
  assert.deepEqual([r.a[1],r.b[1],r.delta],[p,q,q-p]);
  const target=new URL(r.signup);
  assert.equal(target.origin+target.pathname,'https://parlay-api.com/signup');
  assert.equal(target.searchParams.get('utm_campaign'),'odds_cost_compare');
  assert.equal(target.searchParams.has('tier'),false);
  assert.equal(target.searchParams.get('next'),r.path);
  const project=new URL(r.path,target);
  assert.equal(project.pathname,'/playground');
  assert.equal(project.hash,'#project');
  assert.equal(project.searchParams.get('markets'),input.markets.join(','));
  for(const key of ['hours','days','interval'])assert.equal(project.searchParams.get(key),String(input[key]));
});
for(const [i,cfg] of [{days:0},{days:32},{hours:0},{hours:1.1},{hours:25},{sports:0},{sports:51},{sports:NaN},{sports:1.2},{interval:7},{markets:[]},{markets:['props']},{markets:['h2h','h2h']}].entries())
  test('reject invalid configuration '+i,()=>assert.throws(()=>estimate({...standard,...cfg})));
test('no-script links match the fixed example',()=>{
  const r=estimate(standard);
  assert.ok(page.includes('href="'+r.signup.replaceAll('&','&amp;')+'"'));
  assert.ok(page.includes('href="https://parlay-api.com'+r.path.replaceAll('&','&amp;')+'"'));
});
