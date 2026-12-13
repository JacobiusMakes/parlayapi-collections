const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const dir=path.join(__dirname,'../docs/same-line');
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
const check=require(path.join(dir,'compare.cjs'));
const a=JSON.parse(read('the-odds-api.json')),b=JSON.parse(read('parlayapi.json'));
const expected={matched:2,line:1,onlyA:1,onlyB:1,invalid:0};
function change(f) {
  const data=structuredClone(b), e=data[0], book=e.bookmakers[0];
  f(e,book,...book.markets);
  return data;
}
test('a five-point finish splits two identically priced spreads',()=>{
  const x=check(a,b);
  assert.deepEqual(x.totals,expected);
  const line=x.rows.find(r=>r.state==='line');
  assert.equal(line.market,'spreads');
  assert.deepEqual(line.left.prices,line.right.prices);
  assert.deepEqual(line.left.points,[-4.5,4.5]);
  assert.deepEqual(line.right.points,[-5.5,5.5]);
});
test('matches by name, preserves source IDs, differing prices and times',()=>{
  const pair=check(a,b).rows[0];
  assert.equal(pair.state,'matched');
  assert.notEqual(pair.left.id,pair.right.id);
  assert.notEqual(pair.left.updated,pair.right.updated);
  assert.deepEqual(pair.right.prices,[1.61,2.4]);
});
test('UTC normalization does not guess through a reschedule or an alias',()=>{
  assert.equal(check(a,change(e=>e.commence_time='2026-11-11T20:00:00-05:00')).common,1);
  for (const x of [change(e=>e.commence_time='2026-11-12T01:00:01Z'),change(e=>e.home_team='Rush')]){
    const rows=check(a,x);
    assert.equal(rows.common,0);
    assert.equal(rows.totals.matched,0);
    assert.ok(rows.rows.every(r=>!r.fixtureMatched));
  }
});
test('only a common bookmaker counts',()=>{
  const x=check(a,change((e,k)=>k.key='somewhere_else'));
  assert.equal(x.totals.matched,0);
  assert.equal(x.totals.onlyA,4);assert.equal(x.totals.onlyB,4);
});
test('total on a different point and an internally inconsistent pair',()=>{
  assert.equal(check(a,change((e,k,h,s,t)=>t.outcomes.forEach(o=>o.point++))).totals.line,2);
  assert.equal(check(a,change((e,k,h,s,t)=>t.outcomes[0].point++)).totals.invalid,1);
});
test('missing clock stays unknown, malformed clock rejected',()=>{
  assert.equal(check(a,change((e,k,h)=>delete h.last_update)).rows[0].right.updated,null);
  for(const date of ['2026-11-12T01:02:03','2026-02-30T12:00:00Z','2026-11-12T01:00:00+24:00','bad'])
    assert.throws(()=>check(a,change((e,k,h)=>h.last_update=date)));
});
test('invalid, incomplete and suspended outcomes are never compared',()=>{
  for (const invalid of [null,'1.1',0,1,-110,100,Infinity])
    assert.equal(check(a,change((e,k,h)=>h.outcomes[0].price=invalid)).totals.invalid,1);
  for(const f of [(e,k,h)=>h.outcomes.pop(),(e,k,h)=>h.outcomes.push({name:'Draw',price:2}),
    (e,k,h)=>h.outcomes[1].name=h.outcomes[0].name,(e,k,h)=>h.outcomes[0].point=0,
    (e,k,h)=>h.outcomes[0].description='Player',(e,k,h)=>h.outcomes[0].active=false,
    (e,k,h)=>h.suspended=true,(e,k,h,s)=>s.outcomes[0].point++])
    assert.equal(check(a,change(f)).totals.invalid,1);
  assert.equal(check(a,change((e,k)=>k.status='withdrawn')).totals.invalid,3);
  assert.equal(check(a,change(e=>e.removed=true)).totals.invalid,4);
});
test('ambiguous or unsupported snapshots fail before returning a partial report',()=>{
  for(const input of [null,{events:b},[null],Array(101).fill(b[0]),[...b,...b],
    [...b,...change(e=>e.id='another')],[...b,...change(e=>e.away_team='different')],
    change(e=>e.sport_key='baseball_mlb'),change((e,k)=>e.bookmakers.push(k)),
    change((e,k,h)=>k.markets.push(h)),change((e,k,h)=>h.key='alternate_spreads')])
    assert.throws(()=>check(a,input));
});
test('empty snapshots have no inferred matches',()=>{
  assert.equal(check([],[]).rows.length,0);
  assert.equal(check([],b).totals.onlyB,4);
});
test('Node JSON and fail-closed diagnostics',()=>{
  const run=(...args)=>spawnSync(process.execPath,['compare.cjs',...args],{cwd:dir,encoding:'utf8'});
  const ok=run('the-odds-api.json','parlayapi.json');
  assert.equal(ok.status,0);assert.deepEqual(JSON.parse(ok.stdout),check(a,b));
  for(const bad of ['index.html','not-a-real-export-123456']){
    const r=run(bad,'parlayapi.json');
    assert.equal(r.status,1);assert.equal(r.stdout,'');assert.ok(!r.stderr.includes(bad));
  }
});
test('offline page embeds the exact checker and fixtures with a pinned script',()=>{
  const html=read('index.html'),js=html.split('<script>')[1].split('</script>')[0];
  assert.ok(js.startsWith(read('compare.cjs').split('if (typeof module')[0]));
  assert.ok(js.includes('const demo='+JSON.stringify([a,b])+';'));
  const hash=require('node:crypto').createHash('sha256').update(js).digest('base64');
  assert.ok(html.includes("script-src 'sha256-"+hash+"'"));
  for(const what of ['connect-src','form-action','default-src'])assert.ok(html.includes(what+" 'none'"));
  assert.doesNotMatch(js,/fetch\(|XMLHttpRequest|sendBeacon|localStorage|innerHTML/);
});
