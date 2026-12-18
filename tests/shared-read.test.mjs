import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {playRound, nextStep} from '../docs/odds-request-audit/board-lab.mjs';
import {shareInFlight} from '../docs/odds-request-audit/share-board.mjs';

const audit=createRequire(import.meta.url)('../docs/odds-request-audit/audit.js');

test('the scoreboard, alert and model share a pending read, each gets an independent object',async()=>{
  const round=await playRound('together');
  assert.equal(round.requests,1);
  assert.deepEqual(round.views.map(v=>v.sequence),[1,1,1]);
  round.views[0].market.home=-190;
  assert.deepEqual(round.views.map(v=>v.market.home),[-190,-105,-105]);
});

test('a model starting after settlement gets a second snapshot',async()=>{
  const round=await playRound('late');
  assert.equal(round.requests,2);
  assert.deepEqual(round.views.map(v=>v.sequence),[1,1,2]);
  assert.deepEqual(round.views.map(v=>v.market.home),[-105,-105,-120]);
});

test('one 429 reaches all three readers and yields neither a price nor a plan',async()=>{
  const r=await playRound('limited');
  assert.equal(r.requests,1);
  assert.deepEqual(r.views,[429,429,429]);
  assert.equal(nextStep(r,audit),null);
  await assert.rejects(playRound('anything else'));
});

test('single-process helper recovers without caching the error or replaying the last board',async()=>{
  let calls=0;
  const get=shareInFlight(()=>{if(++calls===1)throw Error('offline');return {calls};});
  const responses=await Promise.allSettled([get(),get(),get()]);
  assert.ok(responses.every(r=>r.status==='rejected' && r.reason.message==='offline'));
  assert.equal(calls,1);
  assert.deepEqual(await get(),{calls:2});
  assert.deepEqual(await get(),{calls:3});
  await assert.rejects(get('different client'),TypeError);
  assert.equal(calls,3);
});

test('a one-market, one-region NBA schedule only uses the measured calls for this simulation',async()=>{
  for(const [mode,total,tier] of [['together',10800,'Starter'],['late',21600,'Pro']]){
    const x=nextStep(await playRound(mode),audit);
    assert.deepEqual([x.original,x.usage,x.tier],[32400,total,tier]);
    const base={utm_source:'github_pages',utm_medium:'developer_tool',utm_campaign:'odds_request_audit'};
    for(const link of [x.monthly,x.test])assert.equal(new URL(link).origin+new URL(link).pathname,'https://parlay-api.com/signup');
    assert.deepEqual(Object.fromEntries(new URL(x.monthly).searchParams),{...base,tier:tier.toLowerCase(),billing_interval:'month',utm_content:'share_monthly_'+tier.toLowerCase()});
    assert.deepEqual(Object.fromEntries(new URL(x.test).searchParams),{...base,utm_content:'share_signup',next:'/playground?sport=basketball_nba&markets=h2h&interval=1&hours=6&days=30&live=0#project'});
  }
});

test('the audit still forbids network reads, keeps the MIT notice and supplies a download even without scripts',()=>{
  const read=p=>readFileSync(new URL('../docs/odds-request-audit/'+p, import.meta.url),'utf8');
  const html=read('index.html');
  assert.match(html,/connect-src 'none'/);
  assert.match(html,/href="share-board.mjs" download/);
  assert.match(html,/href="share-board-license.txt"/);
  assert.match(read('share-board-license.txt'),/Copyright \(c\) 2026 ParlayAPI/);
  assert.match(html,/id="share-board"/);
  assert.match(html,/script type="module" src="board-lab.mjs"/);
});
