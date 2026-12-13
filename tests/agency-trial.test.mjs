import test from 'node:test';
import assert from 'node:assert/strict';
import {createTrial, replay, examples} from '../docs/agency-trial/trial.mjs';
for (const [id,status,attempts,remaining] of [
  ['client','rights',0,5],['guest','guest',0,5],['tenant','tenant',0,5],
  ['budget','budget',0,2],['missing','incomplete',1,2],['internal','internal',1,2]
]) {
  test(id,()=>{
    assert.ok(Object.hasOwn(examples,id));
    const result = replay(id);
    assert.deepEqual([result.status,result.attempts,result.remaining],[status,attempts,remaining]);
    assert.deepEqual(result.view, id==='internal'?{completeSources:2}:null);
    assert.doesNotMatch(JSON.stringify(result),/Foxes|Comets|-120|-118|110|108|fictional-basketball/);
  });
}
test('a retry cannot reuse a spent budget',()=>{
  const run=createTrial(5);
  assert.equal(run('guest').remaining,5);
  assert.equal(run('missing').remaining,2);
  assert.equal(run('internal').status,'budget');
  assert.equal(run('internal').attempts,0);
});
test('invalid input fails closed',()=>{
  for(const units of [Infinity,NaN,-1,0.5,'5'])assert.throws(()=>createTrial(units));
  for(const value of ['toString','__proto__','override','',['client'],null])assert.throws(()=>replay(value));
});
