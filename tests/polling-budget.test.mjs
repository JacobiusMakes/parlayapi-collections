import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../docs/odds-api-cost/index.html',import.meta.url),'utf8');
const src=html.split('<script id="model">')[1].split('</script>')[0];
const {estimate,withinBudget}=runInNewContext(src+';priceModel',{URLSearchParams});
const standard={sports:1,days:30,hours:6,interval:1,markets:['h2h']};
const keys={nba:'basketball_nba',nfl:'americanfootball_nfl',nhl:'icehockey_nhl'};
for(const [league,sport] of Object.entries(keys))test(league+' opens the corresponding single-league request',()=>{
 const doc=readFileSync(new URL('../docs/'+league+'-odds-api/index.html',import.meta.url),'utf8');
 assert.equal(doc.split('href="../odds-api-cost/?league='+league+'"').length,3);
 const r=estimate({...standard,league});
 assert.equal(new URL(r.signup).searchParams.get('next'),r.path);
 assert.equal(new URL(r.path,'https://parlay-api.com').searchParams.get('sport'),sport);
 assert.equal(r.usage,10800);
 assert.equal(new URL(r.monthly).searchParams.get('tier'),'starter');
});
test('unknown inputs cannot be forwarded to a project',()=>{
 for(const league of ['constructor','__proto__','nba%26foo=hey','mlb','',null,['nba']])
  assert.throws(()=>estimate({...standard,league}));
 for(const budget of [-1,NaN,null,3.5,Infinity,11,'5'])
  assert.throws(()=>withinBudget(standard,budget));
 assert.throws(()=>withinBudget({...standard,markets:[]},5));
});
test('a three-league board can use fewer credits by polling less often',()=>{
 const config={...standard,hours:8,markets:['h2h','spreads','totals'],sports:3};
 const now=estimate(config);assert.equal(now.usage,129600);
 assert.equal(now.a[2],'Business');
 const cut=withinBudget(config,20);
 assert.equal(cut.interval,5);assert.equal(cut.result.usage,25920);
 assert.equal(cut.result.a[2],'Pro');
 assert.equal(config.interval,1);
 assert.equal(withinBudget(config,0),null);
});
test('fastest offered interval under each cap, including exact and unreachable budgets',()=>{
 let runs=0;
 for(const sports of [1,2,3,10,50])for(const hours of [1,6,8,20,24])for(const days of [1,8,25,30,31])
 for(const count of [1,2,3])for(const [cap,allowance] of [[0,1000],[5,20000],[20,100000],[40,1000000],[100,5000000],[200,50000000]]){
  const c={...standard,sports,hours,days,markets:['h2h','spreads','totals'].slice(0,count)};
  const chosen=withinBudget(c,cap);
  const options=[[1,60],[5,12],[15,4],[60,1]];
  const feasible=options.find(([,perHour])=>sports*hours*days*count*perHour<=allowance);
  if(feasible){
   assert.equal(chosen.interval,feasible[0]);assert.ok(chosen.result.a[1]<=cap);
   assert.equal(chosen.result.usage,sports*hours*days*count*feasible[1]);
  }else assert.equal(chosen,null);
  runs++;
 }
 assert.equal(runs,2250);
});

test('two-book comparison links the displayed schedule to a matching league',()=>{
 const read=name=>readFileSync(new URL('../docs/two-books/'+name,import.meta.url),'utf8');
 const doc=read('index.html');
 assert.match(doc,/id="budget" href="\.\.\/odds-api-cost\/\?league=nba"/);
 assert.match(doc,/10,800 requests/);
 const body=read('app.mjs').split('function updateLinks() {')[1].split('  pairedURL=')[0];
 for(const [league,sport] of Object.entries(keys)){
  const nodes={signup:{},budget:{}};
  const current={code:league,next:'/playground?sport='+sport+'&markets=h2h#project'};
  runInNewContext(body,{el:key=>nodes[key],current,URL,signupBase:'https://parlay-api.com/signup?utm_content=collections',content:'collections'});
  assert.equal(nodes.budget.href,'../odds-api-cost/?league='+league);
  const config=estimate({...standard,league});
  assert.equal(config.calls,10800);
  assert.equal(new URL(config.path,'https://parlay-api.com').searchParams.get('sport'),sport);
  assert.equal(new URL(nodes.signup.href).searchParams.get('next'),current.next);
 }
});

test('the three-league preset opens a scoreboard sport even after an EPL lesson',()=>{
 const handler=html.slice(html.indexOf("el('three').addEventListener"),html.indexOf("el('controls').addEventListener('input',paintEdit)"));
 const {scheduleHash}=runInNewContext(src+';priceModel',{URLSearchParams});
 for(const start of ['nba','nfl','nhl','epl']){
  const expected=start==='epl'?'nba':start;
  const fields=['interval','hours','days','sports'];
  const checks=['h2h','spreads','totals'].map(value=>({value}));
  const league={value:start,focus(){}};
  let click,config;
  const nodes={three:{addEventListener(type,fn){assert.equal(type,'click');click=fn;}}};
  runInNewContext(handler,{league,fields,checks,ceiling:{},el:id=>nodes[id]??={},resetBrokenLink(){},
   paintEdit(){
    config={league:league.value,markets:checks.filter(x=>x.checked).map(x=>x.value)};
    for(const field of fields) config[field]=Number(nodes[field].value);
   }
  });
  click();
  assert.equal(scheduleHash(config),'#schedule-v1/'+expected+'/1/8/30/3/h2h-spreads-totals');
  const result=estimate(config);
  assert.equal(new URL(result.path,'https://parlay-api.com').searchParams.get('sport'),keys[expected]);
  assert.equal(new URL(result.signup).searchParams.get('next'),result.path);
  assert.equal(new URL(result.monthly).searchParams.get('tier'),'business');
 }
});
