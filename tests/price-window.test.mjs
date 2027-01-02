import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../docs/odds-api-cost/index.html', import.meta.url),'utf8');
const model=html.split('<script id="model">')[1].split('</script>')[0];
const {windowChecks,estimate,readSchedule}=runInNewContext(model+';priceModel',{URLSearchParams});
const hash=n=>'#schedule-v1/nba/'+n+'/6/30/1/h2h';

test('the four base R examples agree with the calculator and the two-minute window',()=>{
  for(const [interval,offset,count,seen,credits] of [
    [15,0,1,false,720],[5,0,3,false,2160],[5,3,3,true,2160],[1,0,15,true,10800]
  ]){
    const rows=windowChecks(interval,offset);
    assert.equal(rows.filter(r=>r.checked).length,count);
    assert.equal(rows.some(r=>r.checked&&r.price===2.10),seen);
    assert.equal(count*24*30,credits);
    assert.equal(estimate(readSchedule(hash(interval))).usage,credits);
  }
});
test('6:07 and 6:08 capture the move, 6:09 misses it. Every offset preserves cost',()=>{
  for(const interval of [1,5,15]){
    for(let offset=0;offset<interval;offset++){
      const rows=windowChecks(interval,offset);
      assert.equal(rows.length,15);
      assert.equal(rows.filter(r=>r.checked).length,15/interval);
      for(const [i,r] of rows.entries()){
        assert.equal(r.price,(i===7||i===8)?2.10:1.90);
        assert.equal(r.checked,i%interval===offset);
      }
    }
  }
  for(const args of [[60,0],[5,-1],[1,1],[5,5],[5,0.5],['5',3],[5,NaN]]) assert.throws(()=>windowChecks(...args));
});

const code=html.slice(html.indexOf('  function monthlyEntry('),html.indexOf('  const checks ='))+
 html.slice(html.indexOf('  function comparisonEntry('),html.indexOf('  function paint()'));
function calc(search,fragment,referrer='',edits={},imported=true){
  const document={referrer,getElementById:id=>id==='plan-source-note'};
  return runInNewContext(model+';let sharedChoice=null;'+code+`
    const input=priceModel.readSchedule(location.hash);
    if(imported)sharedChoice=JSON.stringify(input);
    const c={...input,...edits},r=priceModel.estimate(c);
    const free=planLink(r.signup,c);
    const paid=r.monthly&&monthlyEntry(planLink(r.monthly,c));
    ({free,paid,share:priceModel.scheduleHash(c)});
  `,{document,URL,URLSearchParams,location:{search,hash:fragment},edits,imported});
}
const params=u=>Object.fromEntries(new URL(u).searchParams);
test('exact reader links carry only their own fixed labels to the plans they fit',()=>{
  for(const [via,minutes,source,medium,campaign] of [
    ['r_sampling',[1,5,15],'github','r_tutorial','point_in_time_replay'],
    ['r_shift',[5],'github','r_tutorial','point_in_time_replay'],
    ['python_scoreboard',[1],'python_sdk','readme','python_no_key']
  ])for(const m of minutes)for(const ref of ['','https://github.com/','https://github.com/JacobiusMakes/repo?SECRET']){
    const r=calc('?via='+via,hash(m),ref);
    assert.equal(r.share,hash(m));
    assert.equal(Boolean(r.paid),m!==15);
    for(const u of [r.free,r.paid].filter(Boolean)){
      const p=params(u);
      assert.equal(p.utm_source,source);
      assert.equal(p.utm_medium,medium);
      assert.equal(p.utm_campaign,campaign);
      assert.equal(p.utm_content,u===r.free?'budget_signup':'budget_monthly_starter');
      assert.ok(!u.includes('SECRET'));
    }
    assert.ok(params(r.free).next.includes('interval='+m+'&hours=6&days=30'));
    if(r.paid)assert.equal(params(r.paid).billing_interval,'month');
  }
});
test('edited, incomplete, mixed and third-party links never inherit tutorial credit',()=>{
  const key='?via=r_sampling';
  for(const [q,fragment,referrer='',edits={},imported=true] of [
    [key,hash(1),'',{hours:8}],[key,hash(1),'',{},false],[key,hash(60)],
    [key,hash(5).replace('nba','nhl')],[key,hash(5).replace('/6/','/7/')],
    ['?via=python_scoreboard',hash(5)],['?via=r_shift',hash(15)],
    [key+'&via=r_sampling',hash(1)],[key+'&private=SECRET',hash(1)],
    [key,hash(1),'https://github.com.fake/'],[key,hash(1),'https://www.google.com/search?q=SECRET'],
    [key,hash(1),'https://other.invalid/'],[key,hash(1),'https://name@github.com/']
  ]){
    const r=calc(q,fragment,referrer,edits,imported);
    for(const u of [r.free,r.paid].filter(Boolean)){
      assert.ok(['schedule_reopen','odds_cost_compare'].includes(params(u).utm_campaign));
      assert.ok(!u.includes('SECRET'));
    }
    if(referrer.includes('google.com'))assert.equal(params(r.paid).utm_content,'gref_monthly_starter');
  }
});
test('R board starts are specific to the five-minute NBA replay',()=>{
 for(const via of ['r_pair_start','r_pair_shift']){
  const q='?via='+via;
  const board=readFileSync(new URL('../docs/two-books/index.html',import.meta.url),'utf8');
  assert.ok(board.includes('href="../odds-api-cost/'+q+hash(5)+'"'));
  const replay=calc(q,hash(5));
  assert.ok(replay.paid);
  for(const u of [replay.free,replay.paid]){
   const p=params(u);
   assert.deepEqual([p.utm_source,p.utm_medium,p.utm_campaign],['r_tutorial','referral',via]);
  }
  assert.equal(replay.share,hash(5));
  for(const args of [[q,hash(1)],[q,hash(15)],[q,hash(5),'https://github.com/'],[q+'&via='+via,hash(5)],[q+'&x=PRIVATE',hash(5)],[q,hash(5).replace('nba','nhl')]]){
   const r=calc(...args);
   assert.equal(params(r.free).utm_campaign,'schedule_reopen');
   assert.ok(!r.free.includes('PRIVATE'));
  }
  assert.equal(params(calc(q,hash(5),'',{},false).free).utm_campaign,'odds_cost_compare');
 }
});
