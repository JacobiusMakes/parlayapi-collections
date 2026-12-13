import test from 'node:test';
import assert from 'node:assert/strict';
import {partition,valid,ranges,SPORT} from '../docs/brasileirao/consulta.mjs';

function sample(){
  return {filters_applied:{sport_key:SPORT,source:null,min_rows:null},
    summary:{total_rows:9,distinct_sources:2,sports_covered:1,earliest_date:'2020-01-01',latest_date:'2022-02-01'},
    by_sport:[{sport_key:SPORT,rows:9,sources:2,first_d:'2020-01-01',last_d:'2022-02-01'}],
    by_source:[{source:'example_a',sports:1,rows:7,first_d:'2020-01-01',last_d:'2021-05-01'},
      {source:'example_b',sports:1,rows:2,first_d:'2021-05-01',last_d:'2022-02-01'}]};
}
test('same day and exact boundaries are inclusive',()=>{
  let {spans,total}=ranges(sample());
  assert.equal(total,9);
  assert.deepEqual(partition(spans,'2021-05-01','2021-05-01'),{full:2,part:0,out:0});
  assert.deepEqual(partition(spans,'2020-01-01','2021-05-01'),{full:1,part:1,out:0});
  assert.deepEqual(partition(spans,'2018-05-01','2023-01-01'),{full:0,part:2,out:0});
  assert.deepEqual(partition(spans,'2018-05-01','2019-01-01'),{full:0,part:0,out:2});
});
test('leap day, partial dates and reversed dates',()=>{
  assert.ok(valid('2020-02-29','2020-03-01'));
  for(const d of ['2019-02-29','2020-09-31','','2019','2021-01-02','0020-01-01','2020-01-15T00:00Z'])
    assert.throws(()=>partition([],d,'2020-12-31'));
});
for(const [title,change] of Object.entries({
  'wrong league':x=>x.filters_applied.sport_key='other',
  'filtered source':x=>x.filters_applied.source='example_a',
  'truncated list':x=>x.by_source.pop(),
  'empty response':x=>x.by_source=[],
  'missing source':x=>x.by_source[0].source=' ',
  'duplicate name':x=>x.by_source[0].source=' EXAMPLE_B ',
  'inconsistent totals':x=>x.by_source[0].rows=5,
  'zero rows':x=>x.by_source[0].rows=0,
  'wrong dates':x=>x.by_source[1].first_d='2025-01-01',
  'rolled date':x=>x.by_source[1].first_d='2021-02-29',
  'summary disagrees':x=>x.summary.earliest_date='2020-01-02',
  'invalid league row':x=>x.by_sport=[null],
  'summary only':x=>delete x.by_source,
  'multiple sports':x=>x.by_source[0].sports=2
})){
  test('reject '+title,()=>{let x=sample();change(x);assert.throws(()=>ranges(x))});
}
