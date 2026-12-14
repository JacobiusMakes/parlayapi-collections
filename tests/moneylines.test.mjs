import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {selection} from '../docs/two-books/check.mjs';
import {results,heading,price} from '../docs/moneylines/board.mjs';

for(const league of ['nfl','nhl']){
  const {key,endpoint,next}=selection(league);
  const game=()=>({
    sport_key:key, events_returned:1,
    events:[{id:'fictional',sport_key:key,home_team:'Home',away_team:'Away',
      bookmakers:['fanduel','draftkings'].map((book,i)=>({
        key:book, markets:[{key:'h2h',last_update:'2026-01-01T00:00:00Z',
          outcomes:[{name:'Home',price:-122},{name:'Away',price:110+i}]}]
      }))
    }]
  });
  test(league+' matches teams and books by name',()=>{
    const rows=results(game(),league);
    assert.deepEqual(rows[0].pair[0].prices,[111,110]);
    assert.equal(rows[0].pair[1].team,'Home');
    assert.equal(price(110),'+110');
    assert.equal(price(-122),'-122');
    assert.match(heading(rows),/^1 of 1 /);
  });
  test(league+' distinguishes an empty sample from bad data',()=>{
    assert.match(heading(results({sport_key:key,events:[]},league)),/zero events/);
    assert.throws(()=>results({...game(),events_returned:0},league));
    const v=game(); v.events[0].sport_key='basketball_nba';
    assert.throws(()=>results(v,league));
  });
  test(league+' skips a third outcome, suspended prices and missing books',()=>{
    const data=game(),books=data.events[0].bookmakers;
    const market=books[0].markets[0];
    market.outcomes.push({name:'Draw',price:400});
    assert.equal(results(data,league)[0].pair,null);
    market.outcomes.pop(); market.suspended=true;
    assert.equal(results(data,league)[0].pair,null);
    books.shift();
    assert.equal(results(data,league)[0].pair,null);
  });
  test(league+' checks the clock boundary and settlement flags',()=>{
    const data=game(),m=data.events[0].bookmakers[0].markets[0];
    m.last_update='2026-01-01T00:02:00Z';
    assert.ok(results(data,league)[0].pair);
    m.includes_overtime=false;
    assert.equal(results(data,league)[0].pair,null);
    delete m.includes_overtime;
    for(const clock of ['2026-01-01T00:02:01Z','2026-01-01T00:00:00',null]){
      m.last_update=clock;
      assert.equal(results(data,league)[0].pair,null);
    }
  });
  test(league+' static guide keeps a working keyless request and sport continuation',()=>{
    const html=readFileSync(new URL('../docs/'+league+'-odds-api/index.html',import.meta.url),'utf8');
    assert.ok(html.includes("curl -fsS '"+endpoint+"'"));
    const u=new URL(html.match(/id="key" href="([^"]+)"/)[1].replaceAll('&amp;','&'));
    assert.equal(u.origin+u.pathname,'https://parlay-api.com/signup');
    assert.equal(u.searchParams.get('next'),next);
    assert.equal(u.searchParams.get('utm_content'),league);
    assert.ok(html.includes('../two-books/?league='+league));
  });
}
