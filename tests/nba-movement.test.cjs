const test=require('node:test');
const a=require('node:assert/strict');
const {take,compare}=require('../docs/nba-odds-api/price-changes/compare.js');
const sport_key='basketball_nba';
const now=Date.parse('2026-12-14T21:00:00Z');
const iso=n=>new Date(now+n).toISOString();
function fixture(){
 const book={key:'sample',markets:[{key:'h2h',last_update:iso(-20000),
   outcomes:[{name:'A',price:-120},{name:'B',price:105}]}]};
 return {sport_key,events_returned:1,events:[{sport_key,id:'id-1',canonical_event_id:'event',commence_time:iso(800000),
   home_team:'B',away_team:'A',bookmakers:[book]}]};
}
function edit(fn){
 const d=fixture(),g=d.events[0],b=g.bookmakers[0],m=b.markets[0],o=m.outcomes;
 fn(g,b,m,o,d);
 return d;
}
const first=take(fixture(),now);
const checked=fn=>compare(first,take(edit(fn),now+60000));
test('one changed team, same timestamp',()=>{
 const r=checked((g,b,m,o)=>o[1].price=110);
 a.equal(r.count,1);a.equal(r.later,0);a.equal(r.changed,1);a.equal(r.sides,1);
});
test('order independent, newer clock and same prices',()=>{
 const r=checked((g,b,m,o)=>{m.last_update=iso(20000);o.reverse()});
 a.equal(r.later,1);a.equal(r.changed,0);a.equal(r.sides,0);
});
test('two changed sides are one pair and a backwards clock is reported',()=>{
 const r=checked((g,b,m,o)=>{m.last_update=iso(-60000);o[0].price=-115;o[1].price=104});
 a.equal(r.changed,1);a.equal(r.backwards,1);a.equal(r.sides,2);
});
for(const [label,fn] of Object.entries({
 'market future':(g,b,m)=>m.last_update=iso(61000),
 'invalid day':(g,b,m)=>m.last_update='2026-02-29T16:00:00Z',
 'ambiguous clock':(g,b,m)=>m.last_update='2026-12-14T20:00:00',
 'missing market clock':(g,b,m)=>{b.last_update=iso(1000);delete m.last_update},
 'duplicate sources':(g,b)=>g.bookmakers.push(structuredClone(b)),
 'duplicate markets':(g,b,m)=>b.markets.push(structuredClone(m)),
 'draw included':(g,b,m,o)=>o.push({name:'Draw',price:100}),
 'no home':(g,b,m,o)=>o[1].name='A',
 'noninteger':(g,b,m,o)=>o[1].price=1.03,
 'ambiguous price':(g,b,m,o)=>o[0].price='120',
 'suspended':(g,b,m,o)=>o[1].is_suspended=true,
 'alternate':(g,b,m)=>m.point=0,
 'in play':g=>g.in_play=true,
 'tipoff passed':g=>g.commence_time=iso(30000),
 'period':(g,b,m)=>m.period='q1',
 'closed source':(g,b)=>b.status='closed',
 'conflicting scope':(g,b)=>b.sport_key='baseball_mlb',
 'duplicate event':(g,b,m,o,d)=>{d.events.push(structuredClone(g));d.events_returned=2}
})) test('exclude '+label,()=>{
 const r=checked(fn);a.equal(r.count,0);a.equal(r.firstOnly,1);a.equal(r.lastOnly,0);
});
for (const [label,change] of Object.entries({
 'source':(g,b)=>b.key='different',
 'canonical event':g=>g.canonical_event_id='other',
 'event':g=>g.id='new',
 'home/away':g=>{[g.home_team,g.away_team]=[g.away_team,g.home_team]},
 'time':g=>g.commence_time=iso(990000)
})) test('do not join a different '+label,()=>{
 const r=checked(change);a.equal(r.count,0);a.equal(r.firstOnly,1);a.equal(r.lastOnly,1);
});
test('bad envelope is distinct from a valid empty response',()=>{
 for (const bad of [null,{...fixture(),sport_key:'nfl'},{...fixture(),events_returned:0},{...fixture(),events:[null]},edit(g=>g.sport_key='nfl')]) a.throws(()=>take(bad,now));
 a.equal(take({sport_key,events:[],events_returned:0},now).pairs.size,0);
 a.throws(()=>compare(first,first));
});
