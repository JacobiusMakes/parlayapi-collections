import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {example,inspect,linkedGame,selection,initialLeague,endpoint,comparePair,compareClocks,payouts} from '../docs/two-books/check.mjs';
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
    assert.equal(payouts(report.rows[0]),null);
    assert.equal(report.rows.length,2);
  });
}

test('normalize the home share separately at each book, then compare',()=>{
  const [game,missing] = inspect(example).rows;
  const pair=comparePair(game);
  assert.equal(comparePair(missing),null);
  assert.equal(pair.clockGapMs,5000);
  assert.deepEqual(pair.homeShares.map(v=>(v*100).toFixed(2)),['57.11','57.98']);
  assert.equal(pair.gapPoints.toFixed(2),'0.87');
  assert.ok(Math.abs(pair.homeShares[0]-261/457)<1e-12);
  assert.ok(Math.abs(pair.homeShares[1]-69/119)<1e-12);
});
test('compare instants with offsets and fractional seconds, ignoring book clocks',()=>{
  const board=structuredClone(example);
  const [a,b]=board.events[0].bookmakers;
  a.last_update=b.last_update='2026-01-10T19:02:12Z';
  b.markets[0].last_update='2026-01-10T14:02:10.990-05:00';
  assert.equal(comparePair(inspect(board).rows[0]).clockGapMs,10);
  b.markets[0].last_update='2026-01-10T14:02:11-05:00';
  assert.equal(comparePair(inspect(board).rows[0]).clockGapMs,0);
});
test('book and outcome order, equal payouts, underdog at home',()=>{
  const board=structuredClone(example);
  const [a,b]=board.events[0].bookmakers;
  for(const book of [a,b]) {
    const [home,away]=book.markets[0].outcomes;
    home.price=book===a?100:-100;
    away.price=-100;
  }
  const calc=()=>comparePair(inspect(board).rows[0]);
  assert.equal(calc().gapPoints,0);
  assert.deepEqual(calc().homeShares,[.5,.5]);
  a.markets[0].outcomes[0].price=200;
  a.markets[0].outcomes[1].price=-200;
  a.markets[0].outcomes.reverse();
  board.events[0].bookmakers.reverse();
  assert.ok(Math.abs(calc().homeShares[0]-1/3)<1e-12);
  assert.ok(Math.abs(calc().gapPoints-100/6)<1e-12);
});
test('do not compute a gap with a missing side or a third outcome',()=>{
  const board=structuredClone(example);
  const sides=board.events[0].bookmakers[0].markets[0].outcomes;
  sides.push({name:'Draw',price:300});
  assert.equal(comparePair(inspect(board).rows[0]),null);
  sides.length=1;
  assert.equal(comparePair(inspect(board).rows[0]),null);
});

test('the labels refer to two books even if bookmaker order is reversed', () => {
  const board = structuredClone(example);
  board.events[0].bookmakers.reverse();
  const {rows} = inspect(board);
  assert.equal(compareClocks(rows[0]), 'DraftKings market timestamp is 5 s earlier than the one from FanDuel.');
  assert.equal(compareClocks(rows[1]), null);
});

test('the earlier book can change, with minutes and seconds labelled explicitly', () => {
  const board = structuredClone(example);
  const [dk, fd] = board.events[0].bookmakers;
  dk.markets[0].last_update = '2026-01-10T20:40:42Z';
  fd.markets[0].last_update = '2026-01-10T19:58:57Z';
  assert.equal(compareClocks(inspect(board).rows[0]), 'FanDuel market timestamp is 41 min 45 s earlier than the one from DraftKings.');
  fd.markets[0].last_update = '2026-01-10T18:40:42Z';
  assert.match(compareClocks(inspect(board).rows[0]), /2 h earlier/);
});

test('compare exact instants across dates, offset zones and matching clocks', () => {
  const board = structuredClone(example);
  const [dk, fd] = board.events[0].bookmakers;
  dk.markets[0].last_update = '2026-01-10T23:59:59.990Z';
  fd.markets[0].last_update = '2026-01-11T01:00:00+01:00';
  assert.match(compareClocks(inspect(board).rows[0]), /0.01 s earlier/);
  dk.markets[0].last_update = '2026-01-11T00:00:00Z';
  assert.equal(compareClocks(inspect(board).rows[0]), 'Both books report the same market timestamp.');
});

test('league selection uses only one literal supported value',()=>{
  for(const query of ['','?league=','?league=nfl&league=nfl','?league=nhl&league=nfl',
                       '?league=constructor','?league=__proto__','?league=https://example.org']) {
    assert.equal(initialLeague(query).code,'nba');
  }
  assert.throws(()=>selection('mlb'));
  assert.equal(endpoint,selection('nba').endpoint);
  assert.throws(()=>inspect({sport_key:'unknown',events:[]},'unknown'));
});

for(const [league,sport] of Object.entries({nba:'basketball_nba',nfl:'americanfootball_nfl',nhl:'icehockey_nhl'})) {
  test(league+' matches the requested board, teams, route and builder',()=>{
    const picked=initialLeague('?via=instagram&league='+league);
    assert.equal(picked.endpoint,'https://parlay-api.com/v1/try/'+sport+'/odds');
    assert.equal(picked.next,'/playground?sport='+sport+'&markets=h2h#project');
    const b=structuredClone(example);
    b.sport_key=sport;
    for (const event of b.events) event.sport_key=sport;
    if(league!=='nba') assert.throws(()=>inspect(b));
    assert.equal(inspect(b,picked.key).complete,1);
    assert.equal(inspect({sport_key:sport,events:[]},picked.key).complete,0);
    b.events[1].sport_key='wrong';
    assert.throws(()=>inspect(b,picked.key));
    b.events[1].sport_key=sport;
    b.sport_key='other';
    assert.throws(()=>inspect(b,picked.key));
  });
}

for (const [key,value] of Object.entries({regulation_only:true,includes_overtime:false,period:1,
  market_scope:'regular time',point:0,draw_no_bet:true,withdrawn:true,is_open:false,status:'SUSPENDED'})) {
  test(key+' at the event, book, market or either outcome prevents a comparison',()=>{
    for(let i=0;i<5;i++) {
      const b=structuredClone(example);
      const e=b.events[0], book=e.bookmakers[1], m=book.markets[0];
      [e,book,m,...m.outcomes][i][key]=value;
      assert.equal(comparePair(inspect(b).rows[0]),null);
    }
  });
}

test('winning totals include the stake and the difference uses rounded cents',()=>{
  const row=inspect(example).rows[0];
  const before=structuredClone(row);
  assert.deepEqual(payouts(row),[
    {team:'Bay Comets', prices:[125,130], cents:[22500,23000], difference:500},
    {team:'Lake Owls', prices:[-145,-150], cents:[16897,16667], difference:230}
  ]);
  assert.deepEqual(row,before);
  assert.equal(payouts(inspect(example).rows[1]),null);
});
test('use team identity even when the bookmaker and outcome orders change',()=>{
  const sample=structuredClone(example);
  const books=sample.events[0].bookmakers.reverse();
  books[0].markets[0].outcomes.reverse();
  assert.deepEqual(payouts(inspect(sample).rows[0]),payouts(inspect(example).rows[0]));
});
for (const [a,b,first,second,gap] of [
  [166,150,26600,25000,1600],[-100,100,20000,20000,0],[-120,-250,18333,14000,4333],
  [-5000,5000,10200,510000,499800],[-110,110,19091,21000,1909]
]){
  test('winning $100 at '+a+' and '+b,()=>{
    const row=inspect(example).rows[0];
    row.quotes[0].away=a;
    row.quotes[1].away=b;
    assert.deepEqual(payouts(row)[0],{team:row.away,prices:[a,b],cents:[first,second],difference:gap});
  });
}
test('withhold totals for mismatched times or an invalid clock',()=>{
  const row=inspect(example).rows[0];
  row.quotes[1].updated='2026-01-10T19:04:11.000Z';
  assert.ok(payouts(row));
  row.quotes[1].updated='2026-01-10T19:04:11.001Z';
  assert.equal(payouts(row),null);
  row.quotes[1].updated='bad';
  assert.equal(payouts(row),null);
});
test('withhold totals for out-of-range, missing, or non-comparable data',()=>{
  for(const v of [Infinity, -5001, 5001, 99, 0, 100.1, '125', null]){
    const row=inspect(example).rows[0];
    row.quotes[1].home=v;
    assert.equal(payouts(row),null);
  }
  for(const change of [{suspended:true},{includes_overtime:false},{regulation_only:true}]){
    const sample=structuredClone(example);
    Object.assign(sample.events[0].bookmakers[0].markets[0],change);
    assert.equal(payouts(inspect(sample).rows[0]),null);
  }
});

test('an exact linked game needs one supported league and a complete local ID',()=>{
  const id='0123456789abcdef'.repeat(2);
  for(const league of ['nba','nfl','nhl']) {
    const q='?via=instagram&league='+league;
    assert.equal(linkedGame(q,'#game='+id),id);
    for(const hash of ['#no-vig','','#game='+id.slice(1),'#game='+id+'0','#game='+id+'&game='+id,'#game=bad','#!game='+id])
      assert.equal(linkedGame(q,hash),null);
    for(const query of ['','?league=other',q+'&league='+league,'?game='+id])
      assert.equal(linkedGame(query,'#game='+id),null);
  }
});

import {initialRival, rivals} from '../docs/two-books/check.mjs';

test('a shared link selects one supported rival and a separate local game',()=>{
  const id='a'.repeat(32);
  assert.equal(initialRival('?via=reddit&league=nhl'),'fanduel');
  for(const key of Object.keys(rivals)){
    const q='?via=reddit&league=nhl&vs='+key;
    assert.equal(initialRival(q),key);
    assert.equal(linkedGame(q,'#game='+id),id);
    assert.equal(initialLeague(q).key,'icehockey_nhl');
    assert.equal(initialRival(q+'&vs='+key),null);
  }
  for(const key of ['', 'other','draftkings','toString','__proto__']){
    assert.equal(initialRival('?vs='+key),null);
    assert.throws(()=>inspect(example,example.sport_key,key));
  }
});

test('selected quotes, payouts and clocks never borrow another book’s prices',()=>{
  const data=structuredClone(example);
  const game=data.events[0];
  const source=structuredClone(game.bookmakers[1]);
  source.key='betrivers';
  source.markets[0].outcomes.find(o=>o.name===game.away_team).price=145;
  game.bookmakers.unshift(source);
  const pick=()=>inspect(data,data.sport_key,'betrivers').rows[0];
  assert.equal(payouts(pick())[0].difference,2000);
  assert.equal(payouts(inspect(data).rows[0])[0].difference,500);
  assert.match(compareClocks(pick()),/DraftKings.*5 s.*BetRivers/);
  source.markets[0].last_update='2026-01-10T19:02:05Z';
  assert.match(compareClocks(pick()),/BetRivers.*6 s.*DraftKings/);
  source.markets[0].last_update='2026-01-10T19:07:05Z';
  assert.equal(payouts(pick()),null);
  source.markets[0].suspended=true;
  assert.equal(pick().quotes[1].state,'Check terms');
  game.bookmakers.push(structuredClone(source));
  assert.equal(pick().quotes[1].state,'Unknown');
  game.bookmakers.shift();
  game.bookmakers.pop();
  assert.equal(pick().quotes[1].state,'Book absent');
  assert.equal(payouts(pick()),null);
});

test('the local command checks the chosen league independently of the saved board',()=>{
  const read=name=>readFileSync(new URL('../docs/two-books/'+name,import.meta.url),'utf8');
  const html=read('index.html');
  const app=read('app.mjs');
  assert.match(app,/el\('cli-sport'\)\.textContent=current\.key/);
  assert.match(html,/const sport = "<span id="cli-sport">basketball_nba<\/span>"/);
  assert.match(html,/inspect\(board,sport,rival\)/);
  assert.doesNotMatch(html,/inspect\(board,board\.sport_key/);
  for(const code of ['nba','nfl','nhl']) {
    const sport=selection(code).key;
    for(const other of ['nba','nfl','nhl']) {
      const board=structuredClone(example);
      board.sport_key=selection(other).key;
      for(const game of board.events) game.sport_key=board.sport_key;
      if(code===other) assert.equal(inspect(board,sport,'fanduel').complete,1);
      else assert.throws(()=>inspect(board,sport,'fanduel'),/Unexpected league response/);
    }
  }
});
