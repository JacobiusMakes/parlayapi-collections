import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const collection = JSON.parse(readFileSync(new URL('../postman/ParlayAPI.postman_collection.json', import.meta.url)));
const items = collection.item.flatMap(g => g.item).filter(i => i.name.includes('(keyed)') && i.event);
assert.equal(items.length, 5);
const account = items.find(i => i.request.url.raw.endsWith('/v1/account'));

function run(item, code, body, ok = false) {
  const labels = [];
  const pm = {
    response: {
      code, to: {have: {status: n => assert.equal(n, code)}},
      json() { if (body === undefined) throw Error('private'); return body; },
    },
    test(label, fn) {
      if (ok) fn();
      else assert.throws(fn);
      assert.doesNotMatch(label, /private-secret/);
      labels.push(label);
    }
  };
  vm.runInNewContext(item.event[0].script.exec.join('\n'), {pm}, {timeout: 500});
  assert.equal(labels.length, 1);
  return labels[0];
}

for (const item of items) {
  test(item.name + ' separates credit, billing and access failures', () => {
    for (const error of ['OUT_OF_USAGE_CREDITS', 'CREDIT_LIMIT_REACHED']) {
      const detail = {error, message: 'private-secret'};
      for (const body of [detail, {detail}]) {
        const label = run(item, 403, body);
        assert.match(label, /Insufficient credits/);
        assert.match(label, item === account ? /dashboard/ : /Account usage/);
        assert.doesNotMatch(label, /zero/i);
      }
      const payment = run(item, 403, {detail: {...detail, payment_failed: true}});
      assert.match(payment, /payment status/);
      assert.match(run(item, 403, {detail, payment_failed: true}), /payment status/);
      assert.doesNotMatch(payment, /Insufficient/);
    }
    assert.match(run(item, 403, {detail:{error:'HISTORICAL_LIMIT'}}), /Inspect/);
    assert.match(run(item, 403, {error:'BILLING_PAST_DUE_SUSPENDED'}), /payment status/);
    assert.match(run(item, 401), /key/);
    assert.match(run(item, 402), /payment status/);
    assert.match(run(item, 429), /Retry-After/);
    assert.match(run(item, 502), /Inspect/);
  });
}

test('Account usage validates the balance and labels the budget without account identifiers', () => {
  for (const [left, expected] of [[0,/Zero/],[1,/short of 3/],[2,/short of 3/],[3,/short of 10/],[9,/short of 10/],[10,/any single/],[1001,/any single/]]) {
    const label = run(account, 200, {credits_remaining:left, email:'private-secret', api_key_fingerprint:'private-secret'}, true);
    assert.match(label,expected);
    if (left < 10) assert.match(label, /dashboard\/billing/);
  }
  for (const body of [undefined, null, 0, {}, {error:true, credits_remaining:1},
      ...[null, '0', false, -1, 0.5, Number.MAX_SAFE_INTEGER+1].map(credits_remaining => ({credits_remaining}))]) {
    assert.match(run(account, 200, body), /unknown/);
  }
});
