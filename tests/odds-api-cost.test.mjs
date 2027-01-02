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

for(const [config,tier] of [
  [{interval:15,days:8},null],
  [{days:25,hours:20,interval:60,sports:2},null],
  [{},'starter'],
  [{markets:['h2h','spreads']},'pro'],
  [{markets:all,hours:24},'business'],
  [{markets:all,hours:24,sports:10},'enterprise'],
  [{markets:all,hours:24,sports:50,days:31},'scale']
]) test('monthly plan only for a paid budget: '+JSON.stringify(config),()=>{
  const settings={...standard,...config};
  const r=estimate(settings);
  assert.equal(r.spare,r.a[0]-r.usage);
  assert.equal(r.slack,Math.floor(r.spare/(settings.sports*settings.markets.length)));
  assert.equal(new URL(r.signup).searchParams.has('tier'),false);
  if(!tier)return assert.equal(r.monthly,null);
  const u=new URL(r.monthly);
  assert.equal(u.origin+u.pathname,'https://parlay-api.com/signup');
  assert.equal(u.hash,'');
  assert.deepEqual([...u.searchParams],[
    ['tier',tier],['billing_interval','month'],['utm_source','github_pages'],
    ['utm_medium','migration_lab'],['utm_campaign','odds_cost_compare'],['utm_content','monthly_'+tier]
  ]);
});
test('with scripting disabled the fixed schedule has a working paid link',()=>{
  const href=estimate(standard).monthly;
  assert.ok(href && page.includes('href="'+href.replaceAll('&','&amp;')+'"'));
});

const {compareQuote}=runInNewContext(engine+';priceModel',{URLSearchParams});
for (const [price,quote,change,monthly,year,month] of [
  [5,'30','90',2500,21000,4],
  [5,'30','300',2500,0,12],
  [5,'30','300.01',2500,-1,13],
  [5,'5.01','0.03',1,9,3],
  [20,'20.00','40',0,-4000,null],
  [40,'20','5',-2000,-24500,null],
  [0,'0','0',0,0,null],
  [0,' 30.5 ','0',3050,36600,0]
]) test('monthly and first-year cents for '+[price,quote,change].join('/'),()=>{
  const r=compareQuote(price,quote,change);
  assert.deepEqual([r.monthly,r.firstYear,r.months],[monthly,year,month]);
});
for(const v of ['',' ','-1','+4','1.234','NaN','Infinity','12e2','1,000','13.','100000000','<script>']){
  test('incomplete or invalid private amount '+JSON.stringify(v),()=>{
    assert.equal(compareQuote(5,v,'0'),null);
    assert.equal(compareQuote(5,'30',v),null);
  });
}

const {nflBoard}=runInNewContext(engine+';priceModel',{URLSearchParams});
for(const cards of [1,4,8,12,16]) for(const minutes of [1,5,15,60]){
  test('one NFL board every '+minutes+' min across '+cards+' cards',()=>{
    const r=nflBoard(cards,minutes);
    const n=4*8*60/minutes;
    assert.equal(r.calls,cards*n);
    assert.equal(r.usage,cards*n*3);
    assert.equal(r.shared.calls,n);
    assert.equal(r.shared.usage,n*3);
    assert.equal(r.avoided,(cards-1)*n*3);
    const path=new URL(r.shared.path,'https://parlay-api.com');
    assert.equal(path.searchParams.get('sport'),'americanfootball_nfl');
    assert.equal(path.searchParams.get('markets'),'h2h,spreads,totals');
    assert.equal(r.shared.monthly!==null,minutes<=5);
  });
}
test('reject invalid duplicates and polling intervals',()=>{
  for(const value of [0,-1,NaN,12.5,'12',32])assert.throws(()=>nflBoard(value,1));
  for(const value of [0,-1,'5',2,NaN])assert.throws(()=>nflBoard(12,value));
});

test('the NBA file comparison prices every market in the migration request',()=>{
  const sample=readFileSync(new URL('../docs/same-line/index.html',import.meta.url),'utf8');
  const markets=sample.match(/regions=us&amp;markets=([a-z0-9,]+)&amp;/)[1].split(',');
  const {readSchedule}=runInNewContext(engine+';priceModel',{URLSearchParams});
  for(const [minutes,credits,tier] of [[1,32400,'pro'],[5,6480,'starter']]){
    const href=sample.match(new RegExp('id="compare-'+minutes+'" href="([^"]+)"'))[1];
    const url=new URL(href);
    assert.equal(url.origin+url.pathname,'https://jacobiusmakes.github.io/parlayapi-collections/odds-api-cost/');
    assert.equal(url.search,'?via=same_line');
    const cfg=readSchedule(url.hash);
    assert.deepEqual(Array.from(cfg.markets),markets);
    assert.deepEqual([cfg.interval,cfg.league,cfg.days,cfg.hours,cfg.sports],[minutes,'nba',30,6,1]);
    const quote=estimate(cfg);
    assert.equal(quote.usage,credits);
    assert.equal(new URL(quote.monthly).searchParams.get('tier'),tier);
    assert.equal(estimate({...cfg,interval:60}).usage,540);
  }
});
