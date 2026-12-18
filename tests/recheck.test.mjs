import test from 'node:test';
import assert from 'node:assert/strict';
import {example} from '../docs/two-books/check.mjs';
import {capture,movement} from '../docs/two-books/recheck.mjs';

const id='a'.repeat(32);
const at=seconds=>new Date(Date.parse('2026-01-10T19:02:00Z')+seconds*1000).toISOString();
const before=at(20), after=at(55);
function board(rival='fanduel', sport=example.sport_key) {
  const b=structuredClone(example);
  b.demo=true;
  b.sport_key=sport;
  b.events_returned=b.events.length=1;
  const [e]=b.events;
  Object.assign(e,{id,sport_key:sport,commence_time:at(3600),commence_time_reported:true});
  e.bookmakers[1].key=rival;
  return b;
}
const snap=(b,time=after,rival='fanduel')=>capture(b,b.sport_key,rival,time);
const markets=b=>b.events[0].bookmakers.map(book=>book.markets[0]);

test('No baseline or no matching game gives no comparison',()=>{
  const a=snap(board(),before), b=snap(board());
  const empty=snap({...board(),events:[],events_returned:0});
  assert.equal(movement(null,b,id),null);
  assert.equal(movement(a,b,'f'.repeat(32)),null);
  assert.equal(movement(a,empty,id),null);
  assert.equal(movement(snap({...board(),events:[],events_returned:0},before),b,id),null);
});

test('Identical prices with identical or newer clocks return an empty change list',()=>{
  const a=snap(board(),before), b=board();
  assert.deepEqual(movement(a,snap(b),id),{before,after,changes:[]});
  for(const m of markets(b)) m.last_update=at(40);
  assert.deepEqual(movement(a,snap(b),id),{before,after,changes:[]});
});

test('Frozen baseline follows teams and book keys across reordered input',()=>{
  const b=board('betmgm'), a=snap(b,before,'betmgm');
  assert.ok(Object.isFrozen(a));
  for(const m of markets(b)) {
    m.last_update=at(40);
    for(const side of m.outcomes) side.price+=5;
    m.outcomes.reverse();
  }
  b.events[0].bookmakers.reverse();
  assert.deepEqual(movement(a,snap(b,after,'betmgm'),id),{before,after,changes:[
    {team:'Bay Comets',book:'draftkings',from:125,to:130},
    {team:'Bay Comets',book:'betmgm',from:130,to:135},
    {team:'Lake Owls',book:'draftkings',from:-145,to:-140},
    {team:'Lake Owls',book:'betmgm',from:-150,to:-145}
  ]});
});

test('Only changed prices count, and the matching book needs a newer clock',()=>{
  const a=snap(board(),before), b=board(), [dk,fd]=markets(b);
  fd.outcomes[0].price=-152;
  dk.last_update=at(40);
  assert.equal(movement(a,snap(b),id),null);
  fd.last_update=at(41);
  assert.deepEqual(movement(a,snap(b),id),{before,after,changes:[
    {team:'Lake Owls',book:'fanduel',from:-150,to:-152}
  ]});
});

test('Same event ID does not bridge rival, league, or non-increasing receipt times',()=>{
  const a=snap(board(),before);
  assert.equal(movement(a,snap(board('caesars'),after,'caesars'),id),null);
  assert.equal(movement(a,snap(board('fanduel','icehockey_nhl')),id),null);
  for(const time of [before,at(19)]) assert.equal(movement(a,snap(board(),time),id),null);
});

function rename(e,side,name) {
  const prior=e[side];
  e[side]=name;
  for(const b of e.bookmakers) b.markets[0].outcomes.find(o=>o.name===prior).name=name;
}
for(const [name,edit] of Object.entries({
  'different ID':e=>e.id='b'.repeat(32),
  'different away team':e=>rename(e,'away_team','Valley Bees'),
  'different home team':e=>rename(e,'home_team','Bay Jets'),
  'changed start':e=>e.commence_time=at(3601),
  'unconfirmed start':e=>e.commence_time_reported=false,
  'zone missing from start':e=>e.commence_time=at(3600).slice(0,-1),
  'missing price':(e,dk)=>delete dk.outcomes[1].price,
  'market clock went backwards':(e,dk,fd)=>fd.last_update=at(15),
  'future market clock':(e,dk)=>dk.last_update=at(56)
})) {
  test('Skip a comparison with '+name,()=>{
    const b=board();
    edit(b.events[0],...markets(b));
    assert.equal(movement(snap(board(),before),snap(b),id),null);
  });
}

test('A game reaching scheduled start between reads no longer qualifies',()=>{
  const b=board();
  b.events[0].commence_time=after;
  assert.equal(movement(snap(b,before),snap(b),id),null);
});

test('Freshness is checked at receipt on both sides, even for synchronized books',()=>{
  const old=board();
  for(const m of markets(old)) m.last_update=at(20-901);
  assert.equal(movement(snap(old,before),snap(board()),id),null);
  const b=board();
  assert.equal(movement(snap(b,before),snap(b,at(16+901)),id),null);
});
