import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {parse, fit, destination}=createRequire(import.meta.url)('../docs/odds-request-audit/audit.js');
const demo={calls:6,credits:16,duplicate_calls:2,duplicate_credits:6,shared_calls:4,shared_credits:10};

test('accept six counts only and allow results without duplicates',()=>{
  assert.deepEqual(parse(JSON.stringify(demo)+'\n'),demo);
  const single={...demo,calls:4,credits:10,duplicate_calls:0,duplicate_credits:0};
  assert.deepEqual(parse(JSON.stringify(single)),single);
});
test('refuse incoherent counts, raw data and extra fields',()=>{
  for (const delta of [{calls:3,shared_calls:2,shared_credits:1999999998,duplicate_calls:1,duplicate_credits:1,credits:1999999999},{credits:99},{duplicate_credits:2},{duplicate_calls:1},{shared_calls:0},{calls:-1},
    {credits:0.7},{url:'private'},{calls:100001,shared_calls:99999},{credits:14,shared_credits:4},
    {credits:10,duplicate_calls:0,calls:4},{calls:3,shared_calls:1}]) {
    assert.throws(()=>parse(JSON.stringify({...demo,...delta})));
  }
  const data=JSON.stringify(demo);
  for(const x of ['abc','[]',null,'at_utc,scope,request,credits',data.replace('16','1.6e1'),data.replace('}',',"credits":16}'),' '.repeat(513)+data])
    assert.throws(()=>parse(x));
});
test('monthly boundaries include each cap exactly, with no plan beyond Scale',()=>{
  const rows=[['Free',1000],['Starter',20000],['Pro',100000],['Business',1000000],['Enterprise',5000000],['Scale',50000000]];
  let prior=0;
  for(const [name,limit] of rows){
    assert.equal(fit(prior+1),name);
    assert.equal(fit(limit),name);
    const u=new URL(destination(name));
    assert.equal(u.origin,'https://parlay-api.com');
    assert.equal(u.pathname,'/signup');
    const params={utm_source:'github_pages',utm_medium:'developer_tool',utm_campaign:'odds_request_audit',utm_content:'signup'};
    if(name!=='Free') Object.assign(params,{tier:name.toLowerCase(),billing_interval:'month',utm_content:'monthly_'+name.toLowerCase()});
    assert.deepEqual(Object.fromEntries(u.searchParams),params);
    prior=limit;
  }
  assert.equal(fit(prior+1),null);
  for(const x of [0,-1,NaN,1.5]) assert.throws(()=>fit(x));
  assert.throws(()=>destination('https://example.com'));
});
