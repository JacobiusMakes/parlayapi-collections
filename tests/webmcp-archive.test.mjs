import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read = f => readFileSync(new URL('../docs/archive-check/'+f,import.meta.url),'utf8');
const {check,tool} = await import('data:text/javascript;base64,'+Buffer.from(read('coverage.js')).toString('base64'));
const x={league:'NHL',source:'fanduel',date:'2026-04-18'};
const a='2026-05-10', b='2026-12-14';
function sample() {
  const bounds={rows:840,first_d:a,last_d:b};
  return {summary:{total_rows:840,earliest_date:a,latest_date:b,sports_covered:1,distinct_sources:1},
    filters_applied:{sport_key:'icehockey_nhl',source:x.source,min_rows:null},
    coverage_scope:{counts_and_dates:'sport_source_intersection'},
    by_source:[{...bounds,source:x.source,sports:1}],by_sport:[{...bounds,sport_key:'icehockey_nhl',sources:1}]};
}
function empty(){
  return {...sample(),summary:{total_rows:0,earliest_date:'',latest_date:'',sports_covered:0,distinct_sources:0},by_source:[],by_sport:[]};
}
const response = (data, status=200,headers={}) => ({status,headers:new Headers({'content-type':'application/json',...headers}),json:async()=>data});
test('fixed anonymous read never includes the date or credentials',async()=>{
  const requests=[];
  const r=await check(x,null,async (url,init)=>{requests.push({url,init});return response(sample());});
  assert.equal(requests.length,1);
  const {url,init}=requests[0];
  assert.equal(url,'https://parlay-api.com/v1/historical/coverage?sport_key=icehockey_nhl&source=fanduel');
  assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');assert.equal(init.referrerPolicy,'no-referrer');
  assert.equal(r.rows,840);assert.equal(r.days_outside,22);assert.equal(r.url,url);
  assert.equal(r.status,'before_range');assert.equal(r.first,a);assert.equal(r.last,b);
  for(const s of ['May 10, 2026','Dec 14, 2026','840','22 days',url.replace('&','&amp;')]) assert.ok(read('index.html').includes(s));
});
test('WebMCP and the visible form offer the same four leagues and sources',()=>{
  assert.equal(tool.name,'check_sportsbook_archive');
  assert.equal(tool.annotations.readOnlyHint,true);
  assert.equal(tool.inputSchema.additionalProperties,false);
  const opts=[...read('index.html').matchAll(/<option(?: value="(\w+)")?(?: selected)?>(\w+)<\/option>/g)].map(m=>m[1]||m[2]);
  assert.deepEqual(opts,[...tool.inputSchema.properties.league.enum,...tool.inputSchema.properties.source.enum]);
  assert.match(read('reader.js'),/document\.modelContext\.registerTool\(tool\)/);
});
test('no request for malformed, arbitrary or extra fields',async()=>{
  let count=0;
  for(const i of [null,[],{}, {...x,league:'constructor'}, {...x,league:['NHL']}, {...x,source:'fanduel&key=hi'}, {...x,key:'sensitive'}, {...x,date:'2026-02-29'},{...x,date:'2026-02-28T04:00Z'}, {...x,date:'2026-04-31'}]){
    assert.equal((await check(i,null,()=>++count)).status,'unknown');
  }
  assert.equal(count,0);
});
test('date bounds are inclusive and cannot prove a price or a complete day',async()=>{
  for(const date of [a,b,'2026-07-04']){
    const r=await check({...x,date},null,async()=>response(sample()));
    assert.equal(r.status,'within_range_unverified');assert.match(r.limits,/unverified/);
  }
  const r=await check({...x,date:'2026-12-15'},null,async()=>response(sample()));
  assert.equal(r.status,'after_range');assert.equal(r.days_outside,1);
});
test('verified empty response is distinct from unknown',async()=>{
  const r=await check(x,null,async()=>response(empty()));
  assert.equal(r.status,'no_rows');assert.equal(r.rows,0);assert.equal(r.first,null);
});
test('contradictory scope, dates or totals fail closed',async()=>{
  for(const edit of [v=>v.filters_applied.source='fanduel_open',v=>v.filters_applied.sport_key='baseball_mlb',
    v=>v.filters_applied.min_rows=12,v=>v.coverage_scope.counts_and_dates='global',v=>v.by_source[0].source='another',
    v=>v.by_sport[0].rows=0,v=>v.by_sport[0].sport_key='other',v=>v.summary.earliest_date='2026-02-29',
    v=>v.summary.total_rows='840',v=>v.summary.total_rows=0,v=>v.summary.latest_date='2025-09-30',v=>v.by_sport=[]]){
    const obj=sample();edit(obj);
    const r=await check(x,null,async()=>response(obj));assert.equal(r.status,'unknown');assert.equal(r.rows,undefined);
  }
});
test('rate limits, transport errors, stale flags and broken JSON never cause a retry',async()=>{
  for(const fn of [()=>response(sample(),429),()=>response(sample(),503),()=>response(sample(),200,{'x-parlay-stale':'true'}),
    ()=>response(sample(),200,{'x-result-degraded':'1'}),()=>response(null),()=>{throw new Error('offline')},
    ()=>response(sample(),200,{'content-type':'text/html'}),()=>({...response(null),json:()=>{throw new Error('invalid')}})]){
    let count=0;
    const r=await check(x,null,async()=>{count++;return fn();});
    assert.equal(count,1);assert.equal(r.status,'unknown');assert.equal(r.rows,undefined);
  }
});
test('cancelled assistant calls do not start a request',async()=>{
  const controller=new AbortController();controller.abort();
  let count=0;const result=await check(x,controller.signal,()=>count++);
  assert.equal(count,0);assert.equal(result.status,'unknown');
});
