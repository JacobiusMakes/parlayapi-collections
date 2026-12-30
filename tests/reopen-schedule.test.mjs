import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';

const html=readFileSync(new URL('../docs/odds-api-cost/index.html',import.meta.url),'utf8');
const code=html.split('<script id="model">')[1].split('</script>')[0];
const {scheduleHash,readSchedule,estimate}=runInNewContext(code+'; priceModel',{URLSearchParams});
const example={sports:3,league:'nba',interval:5,hours:8,days:30,markets:['h2h','spreads','totals']};
const fragment='#schedule-v1/nba/5/8/30/3/h2h-spreads-totals';

test('the README example reopens the 25,920-credit workload and a monthly Pro choice',()=>{
  const md=readFileSync(new URL('../README.md',import.meta.url),'utf8');
  assert.ok(md.includes('odds-api-cost/'+fragment+')'));
  assert.equal(scheduleHash(example),fragment);
  const r=estimate(readSchedule(fragment));
  assert.equal(r.usage,25920);
  assert.equal(new URL(r.monthly).searchParams.get('tier'),'pro');
});
test('all market subsets, cadences and supported example leagues round-trip with the same request and tier',()=>{
  for(const league of ['nba','nfl','nhl','epl']) for(const interval of [1,5,15,60])
    for(const [hours,days,sports] of [[1,1,1],[6,30,1],[8,30,3],[24,31,50]])
      for(let mask=1;mask<8;mask++){
        const markets=example.markets.filter((m,i)=>mask & (1<<i));
        const c={league,interval,hours,days,sports,markets};
        const x=readSchedule(scheduleHash(c));
        assert.deepEqual(JSON.parse(JSON.stringify(x)),c);
        assert.deepEqual(estimate(x),estimate(c));
      }
});
test('no private quote, cap, source, pasted URL or plan information in the workload',()=>{
  assert.equal(scheduleHash({...example,fee:800,limit:12,utm_source:'x',tier:'pro',
    url:'https://example.invalid/private',quote:'111.85'}),fragment);
});
test('an invalid or unsupported schedule can never silently become a valid import',()=>{
  for (const hash of [undefined,null,'','#schedule-v2/nba/5/8/30/3/h2h',fragment+'/',
    fragment+'?tier=scale',fragment+'%20',fragment+'\n',fragment.replace('nba','NBA'),
    fragment.replace('nba','__proto__'),fragment.replace('nba','nhl#nfl'),
    ...['1/24/1/0','0/1/1/1','15/25/31/1','15/20/32/1','5/8/30/51','5/8/30/03',
      '15/8/30/3.1','15/8/30/1e1','15/8/30/','1/8/0/1'].map(x=>fragment.replace('5/8/30/3',x)),
    ...['','h2h-h2h','totals-h2h','spreads-totals-props','h2h%2Dspreads','h2h/'.repeat(99)]
      .map(x=>fragment.split('h2h')[0]+x)])assert.equal(readSchedule(hash),null,String(hash));
});

test('the ninth EPL day changes plan without treating the draw as a second market',()=>{
  for(const [days,usage,tier] of [[8,960,'Free'],[9,1080,'Starter']]){
    const schedule='#schedule-v1/epl/1/2/'+days+'/1/h2h';
    assert.ok(html.includes('href="'+schedule+'"'));
    const r=estimate(readSchedule(schedule));
    assert.equal(r.usage,usage);
    assert.equal(r.a[2],tier);
    assert.equal(r.path,'/playground?sport=soccer_epl&markets=h2h&interval=1&hours=2&days='+days+'&live=0#project');
    assert.equal(new URL(r.signup).searchParams.get('next'),r.path);
    assert.equal(r.monthly && new URL(r.monthly).searchParams.get('tier'),days===8 ? null : 'starter');
  }
});
