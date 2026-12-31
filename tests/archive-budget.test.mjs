import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const code = readFileSync(new URL('../docs/archive-check/budget.js',import.meta.url),'utf8');
const {budget} = await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
const ms = date => Date.parse(date+'T00:00:00Z');
const now = ms('2026-12-15') + 43200000;
const data = {status:'within_range_unverified', rows:12, first:'2015-01-01', last:'2026-12-14', date:'2026-11-15'};
test('one US moneyline call per UTC date, not per game or row',()=>{
  const result=budget(data,now);
  assert.equal(result.requests,30);
  assert.equal(result.through,'2026-12-14');
  assert.equal(result.credits,300);
  assert.equal(result.name,'Business'); // 30 days plus 12 elapsed hours
  assert.equal(budget({...data,date:data.last},now).credits,10);
  assert.equal(budget({...data,date:'2024-02-28',last:'2024-03-01'},now).credits,30);
  assert.equal(budget({...data,last:'2030-12-31'},now).through,'2026-12-15');
});
for (const [hours,name,after] of [[48,'Free','Starter'],[168,'Starter','Pro'],[720,'Pro','Business'],
  [2160,'Business','Enterprise'],[8760,'Enterprise','Scale'],[87600,'Scale',null]]) {
  test(name+' limit uses precise elapsed hours. A nearly expired match has no purchase link.',()=>{
    const boundary=ms(data.date)+hours*3600000;
    const estimate=budget(data,boundary-7200000);
    assert.equal(estimate.name,name);
    assert.equal(estimate.hours,hours);
    assert.equal(budget(data,boundary).link,null);
    assert.equal(budget(data,boundary).nearLimit,true);
    assert.equal(budget(data,boundary+1).name,after);
    if(name==='Free') return assert.equal(estimate.link,null);
    const u=new URL(estimate.link);
    assert.equal(u.origin+u.pathname,'https://parlay-api.com/signup');
    assert.equal(u.searchParams.size,6);
    assert.deepEqual(Object.fromEntries(u.searchParams),{tier:name.toLowerCase(),billing_interval:'month',
      utm_source:'github_pages',utm_medium:'api_reference',utm_campaign:'archive_plan_fit',utm_content:'monthly_'+name.toLowerCase()});
  });
}
test('no plan for missing, unverified, invalid, empty or future inputs',()=>{
  for(const status of ['before_range','after_range','no_rows','unknown','',undefined])
    assert.equal(budget({...data,status},now),null);
  for(const date of ['2026-02-29','2026-12-15T00:00:00Z','2014-06-01','2026-12-17',null])
    assert.equal(budget({...data,date},now),null);
  assert.equal(budget({...data,rows:0},now),null);
  assert.equal(budget({...data,last:'2025-02-03'},now),null);
  assert.equal(budget({...data,date:'2026-12-17',last:'2026-12-18'},now),null);
  assert.equal(budget(null,now),null);
  assert.equal(budget(data,NaN),null);
});
test('a date outside the largest plan still has a volume estimate but no plan',()=>{
  const out=budget({...data,date:data.first},now);
  assert.ok(out.credits>0);
  assert.equal(out.name,null);
  assert.equal(out.link,null);
});

test('the nearest cheaper start fits the schedule and the active window',()=>{
  assert.deepEqual(budget(data,now).shorter,{name:'Pro',from:'2026-11-16'});
  assert.equal(budget({...data,last:data.date},now).shorter,undefined);
  assert.equal(budget({...data,date:'2026-12-14'},now).shorter,undefined);
  assert.deepEqual(budget({...data,date:'2026-12-13'},now).shorter,{name:'Free',from:'2026-12-14'});
  assert.equal(budget(data,ms('2026-12-16')-1).shorter,undefined);
});

test('the free estimate explains conditional charges and how to verify a paid call',()=>{
  const html=readFileSync(new URL('../docs/archive-check/index.html',import.meta.url),'utf8');
  const text=html.replace(/<[^>]+>/g,'').replace(/\s+/g,' ');
  assert.match(text,/up to 10 credits per (?:UTC )?date/i);
  assert.doesNotMatch(text,/even if the search returns no games/i);
  assert.match(text,/empty.*repeat.*(?:zero|0) credits/i);
  assert.match(text,/x-requests-last/i);
  assert.match(text,/X-Charge-Note/i);
});

test('the rendered ceiling keeps the same date count, lookback and signup destination',()=>{
  const reader=readFileSync(new URL('../docs/archive-check/reader.js',import.meta.url),'utf8');
  const render=reader.slice(reader.indexOf('const el ='),reader.indexOf("el('monthly').addEventListener"));
  const fields={monthly:{removeAttribute(key){delete this[key];}},amount:{},range:{},limit:{},shorter:{}};
  const document={getElementById:id=>fields[id]};
  const show=vm.runInNewContext(render+'\nshowEstimate',{document,budget,Date:class extends Date { static now(){return now;} }});
  show(data);
  assert.equal(fields.amount.textContent,'30 dates · up to 300 credits');
  assert.equal(fields.monthly.href,budget(data,now).link);
  assert.equal(fields.monthly.hidden,false);
  show({...data,date:data.last});
  assert.equal(fields.amount.textContent,'1 date · up to 10 credits');
  assert.equal(fields.monthly.hidden,true);
  assert.equal(fields.monthly.href,undefined);
});
