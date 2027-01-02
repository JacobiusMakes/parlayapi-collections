import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=path=>readFileSync(new URL('../docs/'+path,import.meta.url),'utf8');
const html=read('odds-api-cost/index.html');
const two=read('two-books/app.mjs');
const model=html.split('<script id="model">')[1].split('</script>')[0];
const code=html.slice(html.indexOf('  function monthlyEntry('),html.indexOf('  const checks ='))+
 html.slice(html.indexOf('  function comparisonEntry('),html.indexOf('  function paint()'));
const defaults={league:'nba',days:30,hours:6,interval:1,sports:1,markets:['h2h']};
function calc(search,c=defaults,mode='',referrer=''){
 const document={referrer,getElementById:id=>id==='plan-source-note'};
 return runInNewContext(model+';let sharedChoice=null;'+code+`
    if(mode==='share') sharedChoice=JSON.stringify(c);
    if(mode==='board') boardChoice=JSON.stringify(c);
    const r=priceModel.estimate(c);
    ({paid:r.monthly&&monthlyEntry(planLink(r.monthly,c)),free:planLink(r.signup,c),
       credits:r.usage,share:priceModel.scheduleHash(c)});
 `,{document,URL,URLSearchParams,location:{search},c,mode});
}
function fromChecker(league,source,campaign='odds_watch',medium){
 const nodes={signup:{},budget:{}};
 const budget=two.split('function updateLinks() {')[1].split('  pairedURL=')[0];
 const signupBase=new URL('https://parlay-api.com/signup');
 signupBase.searchParams.set('utm_source',source);
 signupBase.searchParams.set('utm_campaign',campaign);
 if(medium!==undefined) signupBase.searchParams.set('utm_medium',medium);
 runInNewContext(budget,{URL,signupBase,content:'nba_check',current:{code:league,next:'/playground'},el:key=>nodes[key]});
 return nodes.budget.href;
}
const get=u=>Object.fromEntries(new URL(u).searchParams);
const networks=['reddit','instagram','threads','x'];
const boards=[
 ['directory_board','directory','two_book_sample'],
 ['two_books','api_client','two_book_sample'],
 ['js_slate_board','sdk_example','js_nba_slate']
];
test('the two-book labels are fixed and unrelated campaigns still use the default schedule',()=>{
 for(const league of ['nba','nhl','nfl']){
  for(const net of networks) assert.equal(fromChecker(league,net),'../odds-api-cost/?league='+league+'&via='+net+'_board');
  for(const source of ['r','unknown','share','via=reddit','constructor'])
   assert.equal(fromChecker(league,source),'../odds-api-cost/?league='+league);
  assert.equal(fromChecker(league,'reddit','other'),'../odds-api-cost/?league='+league);
 }
 assert.match(two,/schedules\(pairedURL,current,Boolean\(change\)\)/);
 assert.match(two,/querySelector\('#paired-signup'\)\.href=links\.free/);
 assert.match(two,/querySelector\('#monthly'\)\.href=links\.paid/);
 assert.match(read('two-books/index.html'),/id="paired-cost"/);
});
test('only the matching GitHub source, medium and campaign enable each board route',()=>{
 for(const league of ['nba','nhl','nfl']){
  const base='../odds-api-cost/?league='+league;
  for(const [via,medium,campaign] of boards){
   assert.equal(fromChecker(league,'github',campaign,medium),base+'&via='+via);
   assert.equal(fromChecker(league,'other',campaign,medium),base);
   assert.equal(fromChecker(league,'github','other',medium),base);
   assert.equal(fromChecker(league,'github',campaign),base);
   assert.equal(fromChecker(league,'github',campaign,'unknown'),base);
  }
  assert.equal(fromChecker(league,'github','two_book_sample','sdk_example'),base);
  assert.equal(fromChecker(league,'github','js_nba_slate','api_client'),base);
 }
});
const fits=[[1,1,'starter'],[2,1,'pro'],[10,1,'business'],[30,4,'enterprise'],[50,4,'scale']];
for(const [via,medium,campaign] of boards){
 test(via+' preserves the league and fixed labels across free and monthly schedules',()=>{
  for(const [league,key] of [['nba','basketball_nba'],['nhl','icehockey_nhl'],['nfl','americanfootball_nfl']]){
   const search='?league='+league+'&via='+via;
   const tags={utm_source:'github',utm_medium:medium,utm_campaign:campaign};
   for(const interval of [1,15]){
    const r=calc(search,{...defaults,league,interval});
    assert.equal(r.credits,interval===1?10800:720);
    assert.equal(r.share,'#schedule-v1/'+league+'/'+interval+'/6/30/1/h2h');
    assert.deepEqual(get(r.free),{
     next:'/playground?sport='+key+'&markets=h2h&interval='+interval+'&hours=6&days=30&live=0#project',
     ...tags,utm_content:'budget_signup'
    });
    if(interval===15) assert.equal(r.paid,null);
   }
   for(const [sports,ratio,tier] of fits){
    const r=calc(search,{...defaults,league,sports,hours:6*ratio,markets:ratio===1?['h2h']:['h2h','spreads','totals']});
    assert.deepEqual(get(r.paid),{tier,billing_interval:'month',...tags,utm_content:'budget_monthly_'+tier});
   }
  }
 });
}
for(const origin of [...networks,'consensus']){
 test(origin+' reaches the calculator and preserves the chosen plan or free project',()=>{
  for(const league of origin==='consensus'?['nba']:['nba','nhl','nfl']){
   const href=origin==='consensus'?read('consensus-odds/index.html').match(/id="compare-cost" href="([^"]+)"/)[1].replace('&amp;','&'):fromChecker(league,origin);
   const search=new URL(href,'https://example.org/two-books/').search;
   const tags=origin==='consensus'?['github','developer_tool','consensus_odds']:[origin,'organic_social','odds_watch'];
   for(const [sports,ratio,tier] of fits){
    const c={...defaults,league,sports,hours:6*ratio,markets:ratio===1?['h2h']:['h2h','spreads','totals']};
    const r=calc(search,c);
    const paid=get(r.paid),free=get(r.free);
    for(const entry of [paid,free]) assert.deepEqual([entry.utm_source,entry.utm_medium,entry.utm_campaign],tags);
    assert.equal(paid.tier,tier);
    assert.equal(paid.billing_interval,'month');
    assert.equal(paid.utm_content,'budget_monthly_'+tier);
    assert.equal(paid.next,undefined);
    assert.equal(free.utm_content,'budget_signup');
    assert.ok(free.next.includes('_'+league+'&markets='));
    assert.equal(free.tier,undefined);
    assert.equal(r.share,calc('',c).share);
   }
   const light=calc(search,{...defaults,league,interval:15});
   assert.equal(light.paid,null);assert.equal(light.credits,720);
   assert.equal(get(light.free).utm_content,'budget_signup');
  }
 });
}
test('no accidental campaign when entry is ambiguous or supplied with private fields',()=>{
 for(const search of ['','?league=nhl&via=consensus','?league=nba&via=wrong','?league=nba&via=reddit_board&via=x_board',
 '?league=nba&via=directory_board&via=two_books','?league=nfl&league=nfl&via=two_books','?league=mlb&via=directory_board',
 '?league=nba&via=js_slate_board&price=SECRET','?league=nba&via=js_slate_board&via=js_slate_board',
 '?via=two_books','?league=nhl&via=directory_board&book=SECRET','?league=nba&via=two_books&utm_source=SECRET',
 '?league=nfl&league=nfl&via=x_board','?via=reddit_board','?league=nba&via=reddit_board&book=SECRET','?league=nba&via=x_board#SECRET']){
  const r=calc(search);
  assert.equal(get(r.paid).utm_campaign,'odds_cost_compare');
  assert.equal(get(r.free).utm_campaign,'odds_cost_compare');
  assert.ok(!JSON.stringify(r).includes('SECRET'));
 }
});
for(const via of ['reddit_board',...boards.map(([via])=>via)]){
 test(via+' respects Google, vendor trial, shared schedule and NFL example labels',()=>{
  const q='?league=nba&via='+via;
  for(const [ref,tag] of [['https://www.google.com/search?q=SECRET','gref_'],['https://jacobiusmakes.github.io/awesome-sports-betting-data/compare-odds-feeds/','trial_']]){
   const r=calc(q,defaults,'',ref);
   assert.equal(get(r.free).utm_campaign,'odds_cost_compare');
   assert.equal(get(r.paid).utm_content,tag+'monthly_starter');
   assert.equal(get(r.paid).utm_campaign,'odds_cost_compare');
   assert.ok(!JSON.stringify(r).includes('SECRET'));
  }
  for(const [mode,campaign] of [['board','nfl_board_check'],['share','schedule_reopen']]){
   const r=calc(q,defaults,mode);
   for(const u of [r.paid,r.free]) assert.equal(get(u).utm_campaign,campaign);
  }
 });
}
test('R board carries its league through pricing without passing arbitrary fields',()=>{
 for(const league of ['nba','nhl','nfl']){
  const base='../odds-api-cost/?league='+league;
  const path=fromChecker(league,'r_tutorial','two_book_r','referral');
  assert.equal(path,base+'&via=r_board');
  for(const args of [['r_tutorial','two_book_r','other'],['r_tutorial','other','referral'],['other','two_book_r','referral']])
   assert.equal(fromChecker(league,...args),base);
  const search=path.slice(path.indexOf('?'));
  for(const interval of [1,5,15]){
   const c={...defaults,league,interval};
   const r=calc(search,c);
   assert.equal(!!r.paid,interval!==15);
   for(const u of [r.free,r.paid].filter(Boolean)){
    const q=get(u);
    assert.deepEqual([q.utm_source,q.utm_medium,q.utm_campaign],['r_tutorial','referral','two_book_r']);
    assert.match(q.utm_content,/^budget_/);
   }
   for(const suffix of ['&via=r_board','&x=PRIVATE'])
    assert.equal(get(calc(search+suffix,c).free).utm_campaign,'odds_cost_compare');
   assert.equal(get(calc(search,c,'','https://example.org').free).utm_campaign,'odds_cost_compare');
  }
 }
});
