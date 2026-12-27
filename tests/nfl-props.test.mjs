import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = name => readFileSync(new URL('../docs/'+name+'/index.html',import.meta.url),'utf8');
const page = read('odds-api-cost');
test('NFL guide hands props off to a distinct keyless example and a keyed check',()=>{
  assert.ok(read('nfl-odds-api').includes('href="../odds-api-cost/#nfl-props"'));
  const section = page.match(/<section class="panel" id="nfl-props"[^]*?<\/section>/)[0];
  assert.match(section,/1,536 requests/);
  assert.ok(section.includes('href="https://parlay-api.com/v1/sandbox/sports/americanfootball_nfl/props?markets=player_pass_yds"'));
  assert.ok(section.includes('GET /v1/sports/americanfootball_nfl/props/coverage'));
  assert.doesNotMatch(section,/h2h|tier=|next=/);
  const signup = new URL(section.match(/href="(https:\/\/parlay-api.com\/signup[^"]+)"/)[1].replaceAll('&amp;','&'));
  assert.equal(signup.searchParams.get('utm_campaign'),'nfl_passing_yards');
});
const engine=page.split('<script id="model">')[1].split('</script>')[0];
const {estimateProps,estimate}=runInNewContext(engine+';priceModel',{URLSearchParams});
test('NFL prop requests count each page independently of the league board',()=>{
  for(const queries of [1,4]) for(const pages of [1,2,3]) for(const minutes of [1,5,15]) {
    const r=estimateProps(queries,pages,minutes,0);
    const calls=4*8*60/minutes*queries*pages;
    assert.equal(r.requests,calls);
    assert.equal(r.credits,calls*3);
    assert.equal(r.total,r.credits);
    assert.equal(r.plan[2],r.total<=1000?'Free':r.total<=20000?'Starter':'Pro');
  }
});
test('384 shared passing yards calls exceed Free, 128 fit',()=>{
  assert.deepEqual([...estimateProps(1,1,5,0).plan],[20000,5,'Starter']);
  assert.equal(estimateProps(1,1,5,0).total,1152);
  assert.equal(estimateProps(1,1,15,0).total,384);
  assert.equal(estimateProps(1,1,15,0).plan[2],'Free');
});
test('adding existing game odds uses credits, without repricing the odds schedule',()=>{
  const board={league:'nba',markets:['h2h','spreads'],days:30,hours:5,interval:1,sports:1};
  const r=estimate(board);
  assert.equal(r.calls,9000);
  assert.equal(r.usage,18000);
  assert.equal(estimateProps(4,1,5,r.usage).total,22608);
  assert.equal(estimateProps(4,1,5,r.usage).plan[2],'Pro');
  assert.equal(estimateProps(1,1,5,r.usage).plan[2],'Starter');
  assert.equal(estimate(board).a[2],'Starter');
});
test('respect each monthly boundary and reject unknown workload inputs',()=>{
  for(const [cap,current,next] of [[1000,'Free','Starter'],[20000,'Starter','Pro'],
    [100000,'Pro','Business'],[1000000,'Business','Enterprise'],[5000000,'Enterprise','Scale']]){
    assert.equal(estimateProps(1,1,15,cap-384).plan[2],current);
    assert.equal(estimateProps(1,1,15,cap-383).plan[2],next);
  }
  for(const args of [[0,1,5,0],[1,4,5,0],[1,1,0,0],[1,1,5,NaN],[1,1,5,null],[1,1,5,-1],[1,1,5,50000000]]) {
    assert.throws(()=>estimateProps(...args));
  }
});
test('changing a paid estimate removes stale signup targets on Free or missing game inputs',()=>{
  const code = page.slice(page.indexOf('function countPropRequests()'),page.indexOf("el('prop-controls').addEventListener"));
  const fields={'prop-queries':{value:'1'},'prop-pages':{value:'1'},'prop-minutes':{value:'5'},
    'prop-combine':{checked:false},'prop-total':{},'prop-charge':{},'prop-fit':{},
    'prop-paid':{removeAttribute(key){delete this[key];}}};
  const draw=runInNewContext(code+';countPropRequests',{
    priceModel:{estimateProps,estimate},el:id=>fields[id],text:(id,v)=>fields[id].textContent=v,
    fmt:n=>n.toLocaleString('en-US'),brokenLink:false,choice:()=>({markets:[]}),URLSearchParams
  });
  draw();
  const paid=fields['prop-paid'];
  assert.match(fields['prop-total'].textContent,/384 requests$/);
  assert.match(fields['prop-charge'].textContent,/1,152 credits/);
  assert.equal(paid.hidden,false);
  assert.equal(new URL(paid.href).searchParams.get('tier'),'starter');
  fields['prop-minutes'].value='15';
  draw();
  assert.ok(paid.hidden && !paid.href);
  assert.match(fields['prop-fit'].textContent,/Free/);
  fields['prop-minutes'].value='5';
  draw();
  assert.ok(paid.href);
  fields['prop-combine'].checked=true;
  draw();
  assert.ok(paid.hidden && !paid.href);
  assert.equal(fields['prop-fit'].textContent,'');
});
