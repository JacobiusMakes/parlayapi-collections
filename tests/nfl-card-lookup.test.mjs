import test from 'node:test';
import assert from 'node:assert/strict';
import {demo, refresh} from '../docs/nfl-odds-api/one-board.mjs';
test('a single mocked league read renders the same twelve IDs in card order', async () => {
  const result = await demo('full');
  assert.equal(result.repeated, 12);
  assert.equal(result.reads, 1);
  assert.deepEqual(result.matched, Array.from({length:12}, (_, i) => 'game-' + (i + 1)));
});
test('an absent game is never replaced by the next game or a stale match', async () => {
  const r = await demo('missing');
  assert.equal(r.matched[6], null);
  assert.equal(r.matched[7], 'game-8');
  assert.equal(r.matched.filter(Boolean).length, 11);
  assert.deepEqual(await refresh(['a'], () => ({events:[]})), [null]);
});
test('valid ID lookup preserves provider data and supports repeated cards',async () => {
  let count = 0;
  const game = Object.freeze({id:'A',books:[]});
  assert.deepEqual(await refresh(['A','a','A'],()=>{count++; return {events:[game]}}),[game,null,game]);
  assert.equal(count,1);
});
test('duplicate, blank and malformed events and read errors fail the refresh', async () => {
  await assert.rejects(demo('duplicate'),/duplicate/);
  await assert.rejects(demo('x'),/Unknown scenario/);
  for (const events of [null, {}, [null], [{id:''}], [{id:5}]]) {
    await assert.rejects(refresh(['x'], () => ({events})), /Invalid/);
  }
  await assert.rejects(refresh(['x'], async () => {throw Error('429')}), /429/);
});
test('blank inputs and unrequested boards use zero reads', async () => {
  let calls = 0;
  const read = () => {calls++};
  for (const ids of [null, 'x', [' '], [10]]) await assert.rejects(refresh(ids, read),/IDs/);
  assert.deepEqual(await refresh([],read), []);
  assert.equal(calls,0);
});
