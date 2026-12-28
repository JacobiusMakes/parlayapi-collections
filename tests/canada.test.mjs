import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkCanada} from '../docs/nhl-odds-api/canada.mjs';

const at = Date.parse('2026-12-28T14:02:00Z');
const key = 'betrivers_ca';
function fixture() {
  return {
    as_of: '2026-12-28T14:02:00.123456+00:00',
    evidence: {available:true, window_hours:24},
    regions: [{key:'us'}, {
      key:'ca', odds_filter_books:[key], h2h_only_books:[key], active_books:[key],
      retired_books:[], paused_books:[], unknown_books:[], not_yet_integrated_books:[],
      books_detail:[{key, status:'active', rows_24h:1}]
    }]
  };
}
test('one active moneyline-only Canadian record returns the report time', () => {
  assert.equal(checkCanada(fixture(), at + 1000), '2026-12-28 14:02 UTC');
});
test('unavailable, stale, or conflicting evidence cannot reconfirm the dated result', () => {
  for (const v of [undefined,null,{}, {error:'no'}]) assert.equal(checkCanada(v,at), null);
  for (const t of [at-62000, at+901000, NaN]) assert.equal(checkCanada(fixture(), t),null);
  for (const change of [
    d=>d.as_of='yesterday', d=>d.evidence.available=false, d=>d.evidence.window_hours=48,
    d=>d.regions.push(d.regions[1]), d=>d.regions.splice(1), d=>d.error='retry',
    (_,r)=>r.books_detail.push(r.books_detail[0]), (_,r)=>r.books_detail[0].key='betrivers',
    (_,r)=>r.books_detail[0].status='unknown', (_,r)=>r.books_detail[0].rows_24h=0,
    (_,r)=>r.h2h_only_books=[], (_,r)=>r.odds_filter_books=['betrivers'],
    (_,r)=>r.active_books=[key,key], (_,r)=>r.paused_books=[key]
  ]) {
    const d=fixture();
    change(d,d.regions[1]);
    assert.equal(checkCanada(d,at),null,String(change));
  }
});
