import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const load = name => readFileSync(new URL('../docs/compare-nfl-projections/'+name,import.meta.url),'utf8');
const page = load('index.html');
const fixture = load('five-games.csv').trimEnd();
const math = page.match(/<script id="math">([\s\S]+?)<\/script>/)[1];
const calculate = runInNewContext(math+'\nscore',{TextEncoder});
const score = rows => structuredClone(calculate(rows));

test('the public file and calculator start with the same rows and the comparison reverses',()=>{
  assert.equal(page.match(/<textarea[^>]+>([\s\S]+?)<\/textarea>/)[1],fixture);
  const r=score(fixture);
  assert.deepEqual(r,{rows:5,original_n:5,revised_n:4,paired_n:4,original_sum:6000,revised_sum:2200,
    paired_original_sum:2000,paired_revised_sum:2200,fallback_sum:6200,closer:2,farther:2,tied:0});
  const omit=score(fixture.split('\n').slice(0,4).join('\n'));
  assert.equal(omit.original_sum,r.paired_original_sum);
  assert.equal(omit.revised_sum,r.paired_revised_sum);
  assert.equal(omit.fallback_sum,omit.revised_sum);
});

test('equal counts can hide disjoint sets, missing results and real zero yards',()=>{
  const r=score('a,0,,-1\nb,,0,3\nc,3,4,\nd,,,');
  assert.deepEqual(r,{rows:4,original_n:1,revised_n:1,paired_n:0,original_sum:100,revised_sum:300,
    paired_original_sum:0,paired_revised_sum:0,fallback_sum:100,closer:0,farther:0,tied:0});
});

test('name trimming, different line endings and missing final TSV cell',()=>{
  assert.deepEqual(score('   \n  A \t-0.09\t0.11\t0.01\r\nB\t4\t5\t\r'),score('a,-0.09,0.11,0.01\nb,4,5,'));
  assert.equal(score('A,-0.09,0.11,0.01').tied,1);
  assert.equal(score('a,0,0,0').paired_n,1);
  assert.equal(score('a,9999.99,-9999.99,9999.99').paired_revised_sum,1999998);
});

test('reject malformed numbers, repeated IDs, mixed separators and headers',()=>{
  for(const x of [' ','a,4,5','6,,,1,','x,4,2,3\n X ,7,8,4','a,1,2,\nb\t1\t2\t3',
    'x,1,2.123,4','a,0,Infinity,1','a,1e2,0,4','abc,10000,10,0','game,original,revised,final',
    'x,,,\nx,,,',';,,,', '   ,2,3,4','a'.repeat(65)+',1,2,3','a,"2",1,2']) assert.throws(()=>score(x));
});

test('guard byte and row limits before grading the batch',()=>{
  const base='a,1,2,3';
  assert.equal(score(base.padEnd(131072)).rows,1);
  assert.throws(()=>score(base.padEnd(131073)),/128 KiB/);
  const rows=Array.from({length:1000},(_,i)=>i+',0,1,1').join('\n');
  assert.equal(score(rows).closer,1000);
  assert.throws(()=>score(rows+'\nz,2,3,4'),/1,000/);
});
