import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => JSON.parse(readFileSync(new URL('../openapi/'+path, import.meta.url)));
const spec = read('sports-data-preview.json');
const operation = spec.paths['/v1/historical/coverage'].get;
const schemas = spec.components.schemas;
const endpoint = spec.servers[0].url+'/v1/historical/coverage';

function buildQuery(input) {
  const url = new URL(endpoint);
  for (const p of operation.parameters) {
    assert.equal(p.in, 'query');
    if (!Object.hasOwn(input, p.name)) {
      if (p.required) throw new Error('Missing '+p.name);
      continue;
    }
    const value = input[p.name];
    if (typeof value !== p.schema.type || value.length < p.schema.minLength) throw new Error('Invalid '+p.name);
    url.searchParams.set(p.name, value);
  }
  return url.href;
}

test('imported coverage can discover exact source keys without sending a blank parameter', () => {
  assert.equal(buildQuery({sport_key:'basketball_nba'}), endpoint+'?sport_key=basketball_nba');
  assert.throws(()=>buildQuery({source:'draftkings'}), /Missing sport_key/);
  assert.throws(()=>buildQuery({sport_key:'basketball_nba', source:''}), /Invalid source/);
  assert.deepEqual(schemas.Filters.properties.source.type, ['string','null']);
  const coverage = operation.responses['200'].content['application/json'];
  assert.equal(coverage.schema.$ref, '#/components/schemas/Coverage');
  assert.equal(schemas.Coverage.properties.by_source.items.$ref, '#/components/schemas/ArchiveSource');
  assert.deepEqual(schemas.ArchiveSource.required, ['source','rows','first_d','last_d']);
  const data = coverage.examples.sourceDiscovery.value;
  assert.equal(data.filters_applied.source,null);
  assert.equal(data.by_source.reduce((n,s)=>n+s.rows,0), data.summary.total_rows);
  const source = data.by_source.find(s=>s.source==='draftkings_open').source;
  assert.equal(buildQuery({sport_key:data.filters_applied.sport_key,source}),
    endpoint+'?sport_key=basketball_nba&source=draftkings_open');
});

test('single-source client and existing explicit-source workflow keep their contracts',()=>{
  assert.equal(buildQuery({sport_key:'basketball_nba',source:'draftkings'}),endpoint+'?sport_key=basketball_nba&source=draftkings');
  const flow=read('check-sport-coverage.arazzo.json').workflows[0];
  assert.ok(flow.inputs.required.includes('archive_source'));
  const step=flow.steps.find(s=>s.operationId===operation.operationId);
  assert.equal(step.parameters.find(p=>p.name==='source').value,'$inputs.archive_source');
  assert.equal(operation.responses['200'].content['application/json'].examples.emptyResult.value.summary.total_rows,0);
  assert.equal(Object.keys(spec.paths).length,2);
  assert.deepEqual(spec.security,[]);
});
