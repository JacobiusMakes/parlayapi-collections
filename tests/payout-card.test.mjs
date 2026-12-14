import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parsePrice,parseStake,compare,fromHash,fragment} from '../docs/payout-card/math.mjs';
import {payouts} from '../docs/two-books/check.mjs';

test('returns include the original stake and round half cents per book',()=>{
  assert.deepEqual(compare(10000,250,220).returns,[35000,32000]);
  assert.deepEqual(compare(10000,-410,-530).returns,[12439,11887]);
  assert.equal(compare(10000,-410,-530).gap,552);
  assert.equal(compare(1,150,-200).gap,1);
  assert.equal(compare(100,-100,100).gap,0);
  assert.equal(compare(1000000,5000,-5000).returns[0],51000000);
});
test('rejects invalid money, decimal odds and ambiguous inputs',()=>{
  for(const v of ['','0','+99','-99','5001','1.95','-100.5','110x','e5','100/1']) assert.equal(parsePrice(v),null);
  assert.equal(parsePrice(' −135 '),-135);
  assert.equal(parsePrice('+105'),105);
  for(const v of ['','-5','0.00','1.001','1.','10000.01','1e1','1,000']) assert.equal(parseStake(v),null);
  assert.equal(parseStake('0.01'),1);
  assert.equal(parseStake('52.1'),5210);
  for(const a of [NaN,100.25,Infinity,-1,'100']) assert.equal(compare(a,105,100),null);
});
test('shares only validated numbers and the league',()=>{
  for(const sport of ['nba','nfl','nhl']) {
    const c=compare(3250,-120,137);
    assert.deepEqual(fromHash(fragment(sport,c)),{...c,sport});
  }
  for(const f of ['#x/10000/120/120','#nba/10/99/100','#nba/0/100/100','#nba/100/100/100?x=1','#nba/100/100/100/foo','#nba/1000001/120/130']) assert.equal(fromHash(f),null);
});
test('matches the actual two-book comparison for every supported integer price',()=>{
  const q=p=>({state:'Pair',home:p,away:-p,updated:'2026-01-01T00:00:00Z'});
  for(let p=100;p<=5000;p++){
    const [away,home]=payouts({complete:true,quotes:[q(p),q(-p)]});
    for(const side of [away,home]){
      const c=compare(10000,...side.prices);
      assert.deepEqual(c.returns,side.cents);
      assert.equal(c.gap,side.difference);
    }
  }
});
