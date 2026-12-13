/* Same Line · ParlayAPI. Run with Node 18+ or use inside the offline HTML. */
function compareBoards(left, right) {
  'use strict';
  const markets = ['h2h','spreads','totals'];
  const requireThat = (ok, msg) => { if (!ok) throw new Error(msg); };
  function label(x) {
    requireThat(typeof x === 'string' && x.trim().length && x.length <= 180 &&
      !/[\x00-\x1f\x7f]/.test(x),'Expected a short, nonempty team, key or event ID.');
    return x.trim();
  }
  function clock(s) {
    requireThat(typeof s === 'string' && /^\d{4}-\d\d-\d\dT(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,3})?(?:Z|[+-](?:0\d|1[0-3]):[0-5]\d|[+-]14:00)$/.test(s),
      'Use ISO dates with seconds, a time zone and at most millisecond precision.');
    const noon = new Date(s.slice(0,10)+'T12:00:00Z');
    requireThat(Number.isFinite(+noon) && noon.toISOString().slice(0,10) === s.slice(0,10) &&
      Number.isFinite(Date.parse(s)), 'Invalid calendar date.');
    return new Date(s).toISOString();
  }
  function inactive(x) {
    return x.suspended===true || x.active===false || x.removed===true ||
      (typeof x.status==='string' && /^(?:suspended|removed|closed|inactive|withdrawn)$/i.test(x.status.trim()));
  }
  function board(input) {
    requireThat(Array.isArray(input) && input.length <= 100,'Expected a JSON array of up to 100 NBA events. Use the unwrapped odds response.');
    const fixtures=new Set(), ids=new Set(), slots=new Map();
    for (const event of input) {
      requireThat(event && event.sport_key === 'basketball_nba', 'Choose NBA responses on both sides.');
      const home=label(event.home_team), away=label(event.away_team), id=label(event.id);
      const start=clock(event.commence_time);
      const game=JSON.stringify([home,away,start]);
      requireThat(home.toLowerCase() !== away.toLowerCase() && !fixtures.has(game) && !ids.has(id),
        'A game, team or event ID is ambiguous. Keep a single snapshot per provider.');
      fixtures.add(game); ids.add(id);
      requireThat(Array.isArray(event.bookmakers),'A game is missing its bookmakers array.');
      const books=new Set();
      for (const b of event.bookmakers) {
        const book=label(b?.key);
        requireThat(!books.has(book) && Array.isArray(b.markets),'Duplicate book or missing markets array.');
        books.add(book);
        for (const m of b.markets) {
          const key=label(m?.key);
          requireThat(markets.includes(key),'Use only full-game h2h, spreads or totals. Remove all other markets.');
          const slot=JSON.stringify([game,book,key]);
          requireThat(slots.size<1500 && !slots.has(slot),'Duplicate market or more than 1,500 book markets.');
          const names=key==='totals'?['Over','Under']:[home,away];
          const quote={game,home,away,id,start,book,key,names,updated:m.last_update==null?null:clock(m.last_update),valid:false};
          slots.set(slot,quote);
          const xs=m.outcomes;
          if ([event,b,m].some(inactive) || !Array.isArray(xs) || xs.length!==2 || xs.some(o=>!o || o.description!=null ||
            !Number.isFinite(o.price) || o.price<=1 || o.price>=100 || inactive(o))) continue;
          const pair=names.map(n=>xs.find(o=>o.name===n));
          if (pair.some(o=>!o)) continue;
          const [a,z]=pair;
          if (key==='h2h' ? (a.point!=null || z.point!=null) :
             (!Number.isFinite(a.point) || !Number.isFinite(z.point) ||
             (key==='spreads' ? a.point!==-z.point : a.point!==z.point || a.point<=0))) continue;
          quote.points=pair.map(o=>o.point??null);
          quote.prices=pair.map(o=>o.price);
          quote.valid=true;
        }
      }
    }
    return {fixtures,slots};
  }
  const a=board(left),b=board(right),rows=[];
  const totals={matched:0,line:0,onlyA:0,onlyB:0,invalid:0};
  for (const key of new Set([...a.slots.keys(),...b.slots.keys()])) {
    const u=a.slots.get(key),v=b.slots.get(key),x=u||v;
    const state=(u&&!u.valid)||(v&&!v.valid)?'invalid':!v?'onlyA':!u?'onlyB':
      u.points.some((t,i)=>t!==v.points[i])?'line':'matched';
    totals[state]++;
    rows.push({state,start:x.start,home:x.home,away:x.away,book:x.book,market:x.key,names:x.names,
      fixtureMatched:a.fixtures.has(x.game)&&b.fixtures.has(x.game),
      left:u||null,right:v||null});
  }
  return {fixtures:[a.fixtures.size,b.fixtures.size],common:[...a.fixtures].filter(k=>b.fixtures.has(k)).length,totals,rows};
}
if (typeof module!=='undefined' && module.exports) {
  module.exports=compareBoards;
  if(require.main===module) {
    const fs=require('node:fs');
    try {
      const files=process.argv.slice(2);
      if(files.length!==2) throw new Error('Usage: node compare.cjs the-odds-api.json parlayapi.json');
      const boards=files.map(f=>{
        const file=fs.statSync(f);
        if(!file.isFile()||file.size>2097152)throw new Error('Use two regular JSON files under 2 MiB each.');
        try{return JSON.parse(fs.readFileSync(f,'utf8'))}catch{throw new Error('Expected valid JSON.')}
      });
      process.stdout.write(JSON.stringify(compareBoards(...boards),null,2)+'\n');
    }catch(e){console.error(e.code?'Could not read an input file.':e.message);process.exitCode=1}
  }
}
