import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(new URL('../docs/odds-api-cost/index.html',import.meta.url),'utf8');
const model=html.split('<script id="model">')[1].split('</script>')[0];
const api=runInNewContext(model+';priceModel',{URLSearchParams});
const nba={league:'nba',interval:1,hours:6,days:30,sports:1,markets:['h2h','spreads','totals']};
test('the NBA exercise keeps all three markets and every minute within a Starter budget',()=>{
  const index=readFileSync(new URL('../docs/index.html',import.meta.url),'utf8');
  assert.ok(index.includes('href="odds-api-cost/?via=nba_window'+api.scheduleHash(nba)+'"'));
  assert.equal(api.estimate(nba).usage,32400);
  const [nights,short]=api.windows(nba,5);
  for(const [x,field,value,cost] of [[nights,'days',18,19440],[short,'hours',3,16200]]){
    assert.equal(x.field,field);
    assert.equal(x.value,value);
    assert.equal(x.result.usage,cost);
    const p=new URL(x.result.monthly).searchParams;
    assert.equal(p.get('tier'),'starter');
    assert.equal(p.get('billing_interval'),'month');
    assert.equal(x.result.path,api.estimate({...nba,[field]:value}).path);
    assert.ok(api.estimate({...nba,[field]:value+1}).usage>20000);
  }
});
test('only whole, positive, maximal windows fit, even if no interval fits',()=>{
  for (const interval of [1,5,15,60]) for (const markets of [['h2h'],['totals','spreads'],nba.markets])
  for(const sports of [1,2,10,50]) for(const [hours,days] of [[1,1],[6,30],[24,31],[5,20]]){
    const cfg={...nba,interval,markets,sports,hours,days};
    for(const [allowance,price] of api.parlay){
      const answers=api.windows(cfg,price);
      for(const k of ['days','hours']){
        const a=answers.find(x=>x.field===k);
        const fits=value=>sports*60/interval*markets.length*(k==='days'?value*hours:value*days)<=allowance;
        let best=cfg[k];
        while(best>0&&!fits(best))best--;
        if(!best||best===cfg[k]){assert.equal(a,undefined);continue;}
        assert.equal(a.value,best);
        assert.equal(a.result.path,api.estimate({...cfg,[k]:best}).path);
        assert.ok(a.result.a[1]<=price);
        if(price===0)assert.equal(a.result.monthly,null);
      }
    }
  }
  assert.equal(api.windows({...nba,interval:60,sports:10,hours:1,days:20},0).length,0);
  assert.equal(api.windows({...nba,sports:50,hours:24,days:31},0).length,0);
  assert.equal(api.windows({...nba,sports:10,interval:5,hours:5,days:20},5)[0].value,11);
  assert.throws(()=>api.windows({...nba,days:0},5));
  assert.throws(()=>api.windows(nba,-1));
});
test('reopened schedules and other referrals stay distinct from the console exercise',()=>{
  const routing=html.slice(html.indexOf('  function comparisonEntry('),html.indexOf('  function paint()'));
  const full=api.scheduleHash(nba);
  function route({search='?via=nba_window',hash=full,referrer=''}={}){
    const link=runInNewContext(model+';let sharedChoice=null;'+routing+`
      const c=priceModel.readSchedule(location.hash);
      sharedChoice=JSON.stringify(c);
      planLink(priceModel.estimate(c).monthly,c);
    `,{URL,URLSearchParams,document:{referrer},location:{search,hash}});
    return new URL(link).searchParams;
  }
  assert.equal(route().get('utm_content'),'full_monthly_pro');
  assert.equal(route({referrer:'https://jacobiusmakes.github.io/parlayapi-collections/'}).get('utm_campaign'),'nba_window_fit');
  for(const opt of [{search:''},{search:'?via=nba_window&extra=yes'},{hash:full.replace('/30/','/18/')},
    {referrer:'https://example.org/'},{referrer:'https://jacobiusmakes.github.io/elsewhere/'}]){
    assert.equal(route(opt).get('utm_campaign'),'schedule_reopen');
  }
});
