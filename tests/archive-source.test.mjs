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

test('the console requests the current schema version',()=>{
  assert.ok(read('docs/console.js').includes("'?v="+JSON.parse(spec).info.version+"'"));
});

// https://developers.openai.com/api/docs/actions/production
test('public operations fit the GPT Actions field limits',()=>{
  for(const path of Object.values(JSON.parse(spec).paths)){
    const op=path.get;
    for(const field of ['summary','description']){
      assert.ok(op[field].trim() && op[field].length<=300,op.operationId+' '+field);
    }
    for(const param of op.parameters){
      assert.ok(param.description.length<=700,op.operationId+' '+param.name);
    }
  }
});
