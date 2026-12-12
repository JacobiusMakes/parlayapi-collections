import test from 'node:test';
import assert from 'node:assert/strict';
import {example,inspect} from '../docs/two-books/check.mjs';
test('book order, outcome order, timestamps and absent books',()=>{
  const b=structuredClone(example);
  b.events[0].bookmakers.reverse();
  b.events[0].bookmakers[1].markets[0].outcomes.reverse();
  const {rows,complete}=inspect(b);
  assert.equal(complete,1);
  assert.deepEqual(rows[0].quotes.map(q=>[q.away,q.home]),[[125,-145],[130,-150]]);
  assert.deepEqual(rows[1].quotes.map(q=>q.state),['Book absent','Book absent']);
});
test('an empty board has no comparison',()=>{
  assert.deepEqual(inspect({...example,events:[],events_returned:0}),{rows:[],complete:0});
});
for(const [name,change] of Object.entries({
  'mismatched count':b=>b.events_returned++, 'wrong sport':b=>b.sport_key='basketball',
  'wrong game sport':b=>b.events[0].sport_key='other', 'repeated game':b=>b.events[1]=b.events[0],
  'ambiguous teams':b=>b.events[0].away_team=b.events[0].home_team,
  'missing ID':b=>delete b.events[0].id, 'missing board':b=>delete b.events
})){
  test(name,()=>{const b=structuredClone(example); change(b); assert.throws(()=>inspect(b));});
}
for(const [name,change] of Object.entries({
  'book list missing':(bs,m,e)=>delete e.bookmakers, 'absent':bs=>bs.pop(),
  'duplicate book':bs=>bs.push(bs[0]),'missing market':bs=>bs[0].markets=[],
  'duplicate market':(bs,m)=>bs[0].markets.push(m),'one side':(_,m)=>m.outcomes.pop(),
  'wrong team':(_,m)=>m.outcomes[0].name='other','invalid price':(_,m)=>m.outcomes[0].price=0,
  'bad zone':(_,m)=>m.last_update='2026-01-11T01:00:00',
  'bad date':(_,m)=>m.last_update='2026-02-31T01:00:00Z',
  'missing time':(_,m)=>delete m.last_update
})){
  test(name,()=>{
    const b=structuredClone(example), e=b.events[0], bs=e.bookmakers;
    change(bs,bs[0].markets[0],e);
    const report=inspect(b);
    assert.equal(report.complete,0);
    assert.equal(report.rows.length,2);
  });
}
