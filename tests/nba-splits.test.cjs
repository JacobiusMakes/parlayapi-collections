const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require.resolve('../docs/nba-splits/nba-splits.10m.js');
const lib = require(path);
const now = Date.parse('2026-12-14T19:24:44Z');
const at = (delta=0) => new Date(now + delta*1000).toISOString();
function sample() {
  const quote = (key, away, home) => ({key,markets:[{key:'h2h',last_update:at(-60),
    outcomes:[{name:'Charlotte Hornets',price:home},{name:'Toronto Raptors',price:away}]}]});
  return {sport_key:'basketball_nba',events_returned:1,events:[
    {id:'f'.repeat(32),sport_key:'basketball_nba',commence_time:at(900),commence_time_reported:true,
      away_team:'Toronto Raptors',home_team:'Charlotte Hornets',
      bookmakers:[quote('bet365',-109,-111),quote('betmgm',-110,-108),quote('fanduel',-108,-108)]}]};
}
function run(change) {
  const d=sample(),e=d.events[0],b=e.bookmakers[0],m=b.markets[0];
  if (change) change(d,e,b,m,m.outcomes[0]);
  return lib.board(d,now);
}
test('By name, not array position. Opposite favorites plus a tie',()=>{
  const result=run(), g=result.games[0];
  assert.deepEqual(g.counts,{home:1,away:1,even:1});
  assert.equal(g.split,true);
  assert.equal(g.rows[0].home,-111);
  const out=lib.menu(result);
  assert.match(out,/^NBA 1 split\n---\nPregame/);
  assert.match(out,/\n--bet365    TOR -109    CHA -111/);
  assert.equal(out.split('href=').length,2);
  assert.match(out,/nba-splits\/\?from=menu$/);
});
for (const [name,change] of Object.entries({
  wrongLeague:d=>d.sport_key='wrong', conflict:(_,e)=>e.sport_key='baseball_mlb',
  nullEntry:d=>d.events=[null], count:d=>d.events_returned=0, missing:d=>delete d.events_returned,
  noBoard:d=>d.events=null, error:d=>d.error='maintenance', badId:(_,e)=>e.id=' ',
  tooMany:d=>{d.events=Array(6).fill(d.events[0]);d.events_returned=6;}
})) test(name,()=>assert.throws(()=>run(change),/Invalid NBA response/));
for(const [name,change] of Object.entries({
  noClock:(_,e)=>delete e.commence_time, missingZone:(_,e)=>e.commence_time='2027-03-10T22:00:00',
  impossible:(_,e)=>e.commence_time='2027-02-29T00:01:00Z',
  started:(_,e)=>e.commence_time=at(0), placeholder:(_,e)=>e.commence_time_reported=false,
  inPlay:(_,e)=>e.in_play=true, identical:(_,e)=>e.away_team=e.home_team,
  extraLabel:(_,e)=>e.home_team+='\nBad | href=https://example.invalid/',
  duplicate:(d,e)=>{d.events.push({...e});d.events_returned++;},
  duplicateMatch:(d,e)=>{d.events.push({...e,id:'0'.repeat(32)});d.events_returned++;},
  repeatOfficial:(d,e)=>{e.canonical_event_id='known';d.events.push({...e,id:'0'.repeat(32),commence_time:at(1000)});d.events_returned++;},
  oneBook:(_,e)=>e.bookmakers.length=1
})) test(name,()=>{
  const x=run(change);assert.equal(x.games.length,0);
  assert.match(lib.menu(x),/No games with two eligible books/);
  assert.doesNotMatch(lib.menu(x),/0 splits|example.invalid/);
});
for(const [name,change] of Object.entries({
  nullBook:(_,e)=>e.bookmakers[0]=null, restricted:(_,e,b)=>b.key='unknown',
  duplicateBook:(_,e,b)=>e.bookmakers.push({...b}),
  staleBook:(_,e,b)=>b.stale_seconds=601, bookFuture:(_,e,b)=>b.last_update=at(1),
  staleMarket:(_,e,b,m)=>m.last_update=at(-601),outOfWindow:(_,e,b,m)=>m.last_update=at(-181),
  futureMarket:(_,e,b,m)=>m.last_update=at(1), missingTime:(_,e,b,m)=>delete m.last_update,
  doubleMarket:(_,e,b,m)=>b.markets.push({...m}), oneSide:(_,e,b,m)=>m.outcomes.pop(),
  wrongOutcome:(_,e,b,m,o)=>o.name='Toronto Raptors',notFullGame:(_,e,b,m)=>m.period=0,
  noOT:(_,e,b,m,o)=>o.includes_overtime=false, suspended:(_,e,b,m)=>m.is_suspended=true,
  invalidPrice:(_,e,b,m,o)=>o.price=0, fractional:(_,e,b,m,o)=>o.price=110.5,
  differentSport:(_,e,b,m)=>m.sport_key='basketball_wnba',
  thirdSide:(_,e,b,m)=>m.outcomes.push({name:'Draw',price:190}),missingPrice:(_,e,b,m,o)=>delete o.price,
  nonPrice:(_,e,b,m,o)=>o.price='-111',withdrawal:(_,e,b,m,o)=>o.withdrawn=true,
  delayed:(_,e,b)=>b.delayed=true,staleFlag:(_,e,b,m)=>m.stale=true
})) test(name,()=>{
  const x=run(change);assert.equal(x.games[0].rows.length,2);
  assert.equal(x.games[0].split,false);assert.match(lib.menu(x),/^NBA 0 splits/);
  assert.doesNotMatch(lib.menu(x),/bet365/);
});
test('Two-minute boundary included',()=>assert.ok(run((d,e,b,m)=>m.last_update=at(-180)).games[0].split));
test('Equal profit across American signs is even',()=>{
  const g=run((d,e,b,m)=>{m.outcomes[0].price=100;m.outcomes[1].price=-100;}).games[0];
  assert.deepEqual(g.counts,{even:2,away:1,home:0});assert.equal(g.split,false);
});
test('Empty sample is distinct from a failed check',()=>{
  const out=lib.menu(run(d=>{d.events=[];d.events_returned=0;}));assert.match(out,/returned no events/);
  assert.doesNotMatch(out,/0 splits/);
});
test('No text from the service becomes a command',()=>{
  const out=lib.menu(run((d,e,b)=>b.title='click\nPay | shell=bad'));
  assert.doesNotMatch(out,/click|shell=/);
});
for (const status of [200,401,429,503,'timeout','malformed']) {
  test('Run the executable once with mocked network '+status, async ()=>{
    let calls=0, stdout;
    const common={exports:{}};
    const ctx={module:common,require:{main:common},AbortSignal,Date:class extends Date{static now(){return now;}},
      console:{log(s){stdout=s;}},fetch:async(url,opts)=>{
        calls++;assert.equal(url,'https://parlay-api.com/v1/try/basketball_nba/odds');
        assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
        if(status==='timeout')throw Error('timeout');
        return {status:status==='malformed'?200:status,json:async()=>status==='malformed'?null:sample()};
      }};
    await vm.runInNewContext(fs.readFileSync(path,'utf8'),ctx);
    assert.equal(calls,1);
    assert.match(stdout,status===200?/NBA 1 split/:status===429?/Request limit/:/NBA \?/);
    if (status!==200)assert.doesNotMatch(stdout,/0 splits|TOR at CHA/);
  });
}
