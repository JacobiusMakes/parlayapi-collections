const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const compare = require('../docs/consensus-odds/compare.js');
const lib = require('../docs/nba-splits/nba-splits.10m.js');
const read = file => fs.readFileSync(path.join(__dirname,'..',file),'utf8');
const page = read('docs/consensus-odds/index.html');
const sample = [{book:'A',away:170,home:-224},{book:'B',away:180,home:-200},{book:'C',away:150,home:-165}];
const close = (actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-9,actual+' ~= '+expected);
test('Worked fictional pair with equal proportional probabilities',()=>{
  const [c,a,b] = compare(sample);
  assert.equal(c.book,'C');
  close(a.awayPct,1500/43);
  close(b.awayPct,a.awayPct);
  close(c.otherPct,a.awayPct);
  close(c.awayPct,10600/271);
  close(a.otherPct,(b.awayPct + c.awayPct)/2);
  assert.equal(c.gapPoints.toFixed(2),'4.23');
  assert.equal(sample[0].book,'A');
});
test('Reader can copy and run the precise code example',()=>{
  const snippet=page.match(/<pre[^>]*><code>([^<]+)<\/code>/)[1], observed=[];
  vm.runInNewContext(snippet,{require:p=>{assert.equal(p,'./compare.js');return compare;},
    console:{log:(...args)=>observed.push(args)}});
  assert.deepEqual(observed,[['C','4.23']]);
});
test('Use other three books and preserve the sign of the widest gap',()=>{
  const d={book:'D',away:300,home:-300,updated:123};
  const [first]=compare([...sample,d]);
  assert.equal(first.book,'D');
  assert.equal(first.updated,123);
  close(first.gapPoints,25-1500/43);
});
test('An even money price has two valid American spellings',()=>{
  compare(sample.map((x,i)=>({book:x.book,away:i%2?-100:100,home:100}))).forEach(x=>close(x.awayPct,50));
});
test('A pair needs three distinct names',()=>{
  assert.throws(()=>compare(sample.slice(1)));
  for(const book of ['a ','',null,'B']) assert.throws(()=>compare([...sample,{...sample[0],book}]));
});
test('Both prices must be whole supported American odds',()=>{
  for(const k of ['away','home']) for(const v of [null,'150',NaN,Infinity,-99,0,50,100.25,5001]) {
    assert.throws(()=>compare([...sample,{...sample[0],book:'D',[k]:v}]));
  }
});
test('Existing NBA adapter resolves outcomes by team and excludes old or suspended rows',()=>{
  const now=Date.parse('2026-12-18T05:00:00Z');
  const at=s=>new Date(now+s*1000).toISOString();
  const e={id:'e'.repeat(32),sport_key:'basketball_nba',home_team:'Boston Celtics',away_team:'Chicago Bulls',
    commence_time_reported:true,commence_time:at(3600),
    bookmakers:['betmgm','fanduel','draftkings','caesars','bet365'].map((key,i)=>({key,
      markets:[{key:'h2h',last_update:at(i===3?-300:-10),suspended:i===4,
        outcomes:[{name:'Boston Celtics',price:sample[i%3].home},{name:'Chicago Bulls',price:sample[i%3].away}]}]}))};
  const board=lib.board({sport_key:e.sport_key,events_returned:1,events:[e]},now);
  assert.equal(board.games[0].rows.length,3);
  assert.equal(compare(board.games[0].rows)[0].book,'DraftKings');
});
test('Entry points, campaign and preserved NBA request',()=>{
  for(const file of ['README.md','docs/index.html','docs/nba-splits/index.html','docs/sitemap.xml','docs/llms.txt']){
    assert.ok(read(file).includes('consensus-odds/'),file);
  }
  const url=new URL(page.match(/href="(https:\/\/parlay-api.com\/signup[^"]+)"/)[1].replaceAll('&amp;','&'));
  assert.deepEqual(Object.fromEntries(url.searchParams),{utm_source:'github',utm_medium:'developer_tool',
    utm_campaign:'consensus_odds',utm_content:'nba_comparison',next:'/playground?sport=basketball_nba&markets=h2h#project'});
});
