import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const collection = JSON.parse(readFileSync(new URL('../postman/ParlayAPI.postman_collection.json', import.meta.url)));
const examples = collection.item.flatMap(g => g.item).filter(i => i.request.url.raw.includes('/props') && i.name.includes('(keyed)'));
assert.equal(examples.length, 2);
for (const item of examples) {
  test(item.name, () => {
    function run(code, rows, meta = {}) {
      const messages = [];
      const pm = {
        response: {code, to: {have: {status: n => assert.equal(n,code)}}, json: () => rows, headers: {get: k => meta[k]}},
        expect(value) { return {to:{be:{an(type){assert.equal(type, "array"); assert.ok(Array.isArray(value));}}}}; },
        test(label, fn) {
          if (code === 200 && Array.isArray(rows)) fn();
          else assert.throws(fn);
          messages.push(label);
        },
      };
      vm.runInNewContext(item.event[0].script.exec.join('\n'), {pm}, {timeout: 500});
      return messages.join(' ');
    }
    assert.match(item.request.description, /12,960/);
    assert.match(item.request.description, /utm_campaign=props_page_postman/);
    assert.doesNotMatch(item.request.description, /no props are posted/);
    assert.match(run(200, [], {'x-requests-last': '0'}), /0 rows.*0 credits.*unknown/);
    const h = {'x-requests-last': '3','x-result-has-more':'false'};
    assert.match(run(200, [{}], h), /1 row.*3 credits.*no next page/);
    assert.match(run(200, [], {...h,'x-result-has-more':'true'}), /more pages/);
    for (const [k,v] of Object.entries({'x-result-truncated':'true','x-result-degraded':'example','x-parlay-stale-age-seconds':'12'})) {
      assert.match(run(200, [], {...h,[k]:v}), /limited or stale/);
    }
    assert.match(run(200, [], {'x-requests-last':'three'}), /cost unknown/);
    assert.match(run(429, []), /HTTP 429/);
    assert.match(run(200, {error:true}), /expected a list/);
  });
}
