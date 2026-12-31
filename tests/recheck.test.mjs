import test from 'node:test';
import assert from 'node:assert/strict';
import {example,selection} from '../docs/two-books/check.mjs';
import {capture,movement,pickComparison,schedules,windowBudget,budgetLink} from '../docs/two-books/recheck.mjs';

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

test('newly listed games do not hide a comparable repeat or change response order',()=>{
  const first=snap(board(),before);
  const next=board();
  next.events.unshift({...structuredClone(next.events[0]),id:'b'.repeat(32)});
  next.events_returned=2;
  const second=snap(next);
  const rows=next.events.slice();
  const totals=new Map(rows.map(row=>[row,true]));
  const changes=new Map(rows.map(row=>[row,movement(first,second,row.id)]));
  assert.equal(pickComparison(rows,totals,changes),rows[1]);
  assert.equal(rows[1].id,id);
  assert.deepEqual(changes.get(rows[1]).changes,[]);
  assert.equal(pickComparison(rows,totals,new Map()),rows[0]);
  totals.delete(rows[1]);
  assert.equal(pickComparison(rows,totals,changes),rows[0]);
  assert.equal(pickComparison(rows,new Map(),changes),undefined);
});

test('repeat schedules separate a free project from a monthly paid selection',()=>{
  for(const code of ['nba','nfl','nhl']){
    const league=selection(code);
    const base=new URL('https://parlay-api.com/signup');
    base.search=new URLSearchParams({next:league.next,utm_source:'github',utm_medium:'directory',utm_campaign:'two_book_sample',utm_content:'pair_directory'});
    const {free,paid}=schedules(base,league);
    const project=new URL(free).searchParams;
    assert.equal(project.get('next'),'/playground?sport='+league.key+'&markets=h2h&interval=15&hours=6&days=30&live=0#project');
    assert.equal(project.has('tier') || project.has('billing_interval'),false);
    assert.equal(project.get('utm_content'),'repeat_directory_'+code);
    assert.deepEqual(Object.fromEntries(new URL(paid).searchParams),{
      tier:'starter',billing_interval:'month',utm_source:'github',utm_medium:'directory',
      utm_campaign:'two_book_sample',utm_content:'monthly_directory_'+code
    });
    assert.equal(base.searchParams.get('next'),league.next);
  }
});

const slate=(...starts)=>starts.map(commence_time=>({commence_time,commence_time_reported:true}));
test('count distinct minute ticks in the hour before each reported start',()=>{
  const five=slate('2026-12-22T00:40:00Z','2026-12-22T00:10:00Z','2026-12-22T00:11:00Z',
                   '2026-12-22T03:30:00Z','2026-12-22T03:10:00Z');
  const received='2026-12-22T03:56:59Z';
  assert.deepEqual(windowBudget(five,received),{minutes:170,hours:3});
  assert.deepEqual(windowBudget(five.reverse(),received),{minutes:170,hours:3});
  assert.deepEqual(windowBudget(slate(before,before),before),{minutes:60,hours:1});
  assert.deepEqual(windowBudget(slate(at(-3600),at(0)),before),{minutes:120,hours:2});
  assert.deepEqual(windowBudget(slate(before,'2026-01-10T14:02:20-05:00'),after),{minutes:60,hours:1});
  assert.deepEqual(windowBudget(slate(at(0),at(1)),after),{minutes:61,hours:2});
});
test('never infer a past slate from empty, mixed, invalid or unreported times',()=>{
  for(const events of [[],slate(before,at(90)),slate(null),slate('2025-02-30T00:00:00Z'),
    slate('2025-02-20T00:00:00'),[{commence_time:before}], [{commence_time:before,commence_time_reported:false}],
    [{commence_time:before,commence_time_reported:'true'}]])
    assert.equal(windowBudget(events,after),null);
  assert.equal(windowBudget(slate(before),'bad'),null);
});
test('budget opens one league and one market without sharing any game data',()=>{
  for(const league of ['nba','nfl','nhl']){
    const current=selection(league);
    const url=budgetLink(current,3,new URL('https://parlay-api.com/signup?utm_source=github&utm_medium=api_client&utm_content=collections&next=private#game=secret'));
    assert.equal(url.origin+url.pathname+url.hash,'https://parlay-api.com/playground#plan');
    assert.deepEqual(Object.fromEntries(url.searchParams),{sport:current.key,markets:'h2h',interval:'1',hours:'3',days:'20',live:'0',
      utm_source:'github',utm_medium:'api_client',utm_campaign:'two_book_windows',utm_content:'collections_'+league});
  }
});

test('both spellings of even money have the same value with unchanged or advancing clocks',()=>{
  for(const price of [100,-100]) for(const tick of [11,40]){
    const b=board(), first=markets(b)[0];
    first.outcomes[0].price=price;
    const a=snap(b,before);
    first.outcomes[0].price=-price;
    first.last_update=at(tick);
    const later=snap(b);
    assert.deepEqual(movement(a,later,id),{before,after,changes:[],evenMoney:true});
    assert.equal(later.games[id].quotes[0].home,-price);
    first.last_update=at(10);
    assert.equal(movement(a,snap(b),id),null);
  }
});

test('a simultaneous real change survives a sign flip, but still requires its own clock',()=>{
  for(const rival of ['fanduel','betmgm','caesars','betrivers','bet365']){
    const b=board(rival), [dk,other]=markets(b);
    dk.outcomes[0].price=-100;
    other.outcomes[1].price=100;
    const a=snap(b,before,rival);
    dk.outcomes[0].price=100;
    other.outcomes[1].price=101;
    assert.equal(movement(a,snap(b,after,rival),id),null);
    other.last_update=at(42);
    other.outcomes.reverse();
    assert.deepEqual(movement(a,snap(b,after,rival),id),{before,after,evenMoney:true,
      changes:[{team:'Bay Comets',book:rival,from:100,to:101}]});
  }
});

test('the NBA example catches the short change only with the intermediate check',()=>{
  const b=board(), dk=markets(b)[0];
  function check(t,price){
    dk.outcomes[0].price=price;
    for(const m of markets(b))m.last_update=at(t-2);
    return snap(b,at(t));
  }
  const first=check(20,-100), second=check(80,105), last=check(920,100);
  assert.deepEqual(movement(first,last,id).changes,[]);
  assert.deepEqual(movement(first,second,id).changes.map(c=>[c.from,c.to]),[[-100,105]]);
  assert.deepEqual(movement(second,last,id).changes.map(c=>[c.from,c.to]),[[105,100]]);
});

test('first pair keeps its original source and offers both displayed schedules',()=>{
  for(const code of ['nba','nfl','nhl']){
    const league=selection(code);
    const url=new URL('https://parlay-api.com/signup?utm_source=teammate&utm_campaign=two_book_share&utm_content=pair_test_link_'+code);
    const first=schedules(url,league,false);
    const repeat=schedules(url,league,true);
    const free=new URL(first.free).searchParams;
    const paid=new URL(first.paid).searchParams;
    assert.equal(free.get('utm_content'),'pair_test_link_'+code);
    assert.equal(free.get('next'),new URL(repeat.free).searchParams.get('next'));
    assert.equal(free.has('tier'),false);
    assert.equal(paid.has('next'),false);
    assert.equal(paid.get('utm_content'),'first_monthly_test_link_'+code);
    assert.equal(paid.get('utm_campaign'),'two_book_share');
    assert.equal(paid.get('utm_source'),'teammate');
    assert.equal(paid.get('tier'),'starter');
    assert.equal(paid.get('billing_interval'),'month');
  }
});
