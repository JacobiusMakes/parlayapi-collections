import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {inspect} from '../docs/fanduel-nba/compare.mjs';
const read = name => JSON.parse(readFileSync(new URL('../docs/fanduel-nba/'+name, import.meta.url)));
const example = () => read('example.json');
const edit = fn => {const board = example(); fn(board.events[0]); return inspect(board).rows[0];};

test('complete pair, one-sided market and Fanatics-only game', () => {
  const report=inspect(example());
  assert.equal(report.events_with_pairs,1);
  assert.deepEqual(report.rows.map(r=>r.state),['pair','incomplete','absent']);
  assert.deepEqual({...report,mode:'fictional',endpoint:null,received_at:null},read('fanduel-nba-fictional.json'));
});

test('market identity and both team names must match without cross-book assembly', () => {
  assert.equal(edit(e => e.bookmakers[0].markets[0].outcomes.reverse()).away_price,125);
  assert.equal(edit(e => e.bookmakers[0].markets[0].outcomes[1].name=e.away_team).state,'incomplete');
  assert.equal(edit(e => e.bookmakers[0].markets[0].key='spreads').state,'incomplete');
  assert.equal(edit(e => e.bookmakers.push({key:'other',markets:[{key:'h2h',outcomes:[e.bookmakers[0].markets[0].outcomes.pop()]}]})).state,'incomplete');
  assert.equal(edit(e => e.bookmakers[0].markets.push(e.bookmakers[0].markets[0])).state,'unknown');
  assert.equal(edit(e => e.bookmakers.push(e.bookmakers[0])).state,'unknown');
  assert.equal(edit(e => e.bookmakers=[{}]).state,'unknown');
  assert.equal(edit(e => e.bookmakers=[]).state,'absent');
});

test('invalid figures never become prices and a missing market clock stays missing', () => {
  for (const x of [true,0,-99,'-145',null,105.5]) {
    assert.equal(edit(e=>e.bookmakers[0].markets[0].outcomes[1].price=x).state,'incomplete');
  }
  const row=edit(e => {delete e.bookmakers[0].markets[0].last_update; e.bookmakers[0].last_update='2025-04-01T10:00:00Z';});
  assert.equal(row.state,'pair');assert.equal(row.market_last_update,null);
});

test('bad envelopes and mismatched event identities fail apart from a true empty list', () => {
  const empty={sport_key:'basketball_nba',events_returned:0,events:[]};
  assert.deepEqual(inspect(empty).rows,[]);
  for (const board of [{},[],{...empty,events:{}},{...empty,events_returned:5},{...empty,sport_key:'baseball_mlb'}]) {
    assert.throws(()=>inspect(board),/unknown/);
  }
  for(const change of [e=>{e.id='';},e=>{e.home_team=e.away_team;},e=>{e.sport_key='soccer_epl';}]) {
    assert.throws(()=>edit(change),/unknown/);
  }
  const board=example();board.events[1].id=board.events[0].id;
  assert.throws(()=>inspect(board),/unknown/);
});
