import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const spec=read('openapi/sports-data-preview.json');
const params=JSON.parse(spec).paths['/v1/historical/coverage'].get.parameters;
const url='https://parlay-api.com/v1/historical/coverage?sport_key=basketball_nba&source=draftkings';

test('the interactive console loads the same checked schema as the OpenAPI guide',()=>{
  const consoleCode=read('docs/console.js');
  assert.equal(read('docs/sports-data-preview.json'),spec);
  const pin='sha384-'+createHash('sha384').update(spec).digest('base64');
  assert.ok(consoleCode.includes("schemaURL = './sports-data-preview.json'"));
  assert.ok(consoleCode.includes("integrity: '"+pin+"'"));
});
test('NBA source example agrees across archive entry points',()=>{
  assert.deepEqual(Object.fromEntries(params.map(p=>[p.name,p.schema.example])),
    {sport_key:'basketball_nba',source:'draftkings'});
  assert.ok(read('docs/index.html').includes('href="'+url.replace('&','&amp;')+'"'));
  assert.ok(read('docs/llms.txt').includes('('+url+')'));
  assert.ok(read('openapi/README.md').includes("'"+url+"'"));
  assert.ok(read('openapi/README.md').includes('"archive_source":"draftkings"'));
  assert.match(read('http/basketball-research.http'),/^@archiveSource = draftkings$/m);
  assert.ok(read('openapi/check-sport-coverage.arazzo.json').includes('for example draftkings.'));
});
