'use strict';
/* Counts two-sided American moneylines in one public preview at a time.
   No auto-refresh, key, local storage or analytics. Keep samples in this tab. */
const priceCheck = (() => {
  const endpoint = 'https://parlay-api.com/v1/try/basketball_nba/odds';
  const sport = 'basketball_nba';
  const record = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const name = s => typeof s === 'string' && s.length > 0 && s.length <= 120 && s === s.trim() &&
    !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(s);
  function clock(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?Z$/.test(value)) return NaN;
    const n = Date.parse(value);
    return Number.isFinite(n) && new Date(n).toISOString().slice(0,19) === value.slice(0,19) ? n : NaN;
  }
  function clear(row) {
    return record(row) && (row.sport_key === undefined || row.sport_key === sport) &&
      ['suspended','is_suspended','withdrawn','locked','is_locked','removed','closed','is_closed',
       'inactive','cancelled','canceled','in_play','is_live','live','completed','is_alternate',
       'regulation_only','draw_no_bet','synthetic','is_estimate','estimated'].every(k => !row[k]) &&
      ['point','period','line','period_key','player','handicap','scope','settlement_type'].every(k => row[k] == null) &&
      ['available','is_available','is_active','active','includes_overtime','is_open'].every(k => !(k in row) || row[k] === true) &&
      (!('status' in row) || ['scheduled','upcoming','open','active','pregame'].includes(row.status));
  }
  const duplicates = values => {
    const all = new Set(), dup = new Set();
    for (const v of values) {
      if (all.has(v)) dup.add(v);
      all.add(v);
    }
    return dup;
  };
  function market(book, event, now) {
    if (!clear(book) || !Array.isArray(book.markets) || !book.markets.every(record)) return null;
    const markets = book.markets.filter(m => m.key === 'h2h');
    const m = markets[0];
    if (markets.length !== 1 || !clear(m) || !Array.isArray(m.outcomes) ||
        m.outcomes.length !== 2 || !m.outcomes.every(clear)) return null;
    const prices = new Map(m.outcomes.map(o => [o.name, o.price]));
    const away = prices.get(event.away_team), home = prices.get(event.home_team);
    if (![away, home].every(p => Number.isSafeInteger(p) && Math.abs(p) >= 100)) return null;
    const updated = clock(m.last_update);
    return updated <= now ? {home,away,updated} : null;
  }
  function take(body, now) {
    const events = body?.events;
    if (!clear(body) || !Number.isFinite(now) || body.sport_key !== sport || body.error ||
        !Array.isArray(events) || events.length !== body.events_returned || events.length > 5 ||
        !events.every(g => record(g) && g.sport_key === sport && name(g.id) &&
          Array.isArray(g.bookmakers) && g.bookmakers.every(record))) throw Error('Invalid NBA response');
    const repeated = duplicates(events.map(g => g.id));
    const canon = duplicates(events.map(g => g.canonical_event_id).filter(name));
    const matchup = g => JSON.stringify([g.away_team,g.home_team,g.commence_time]);
    const duplicateGames = duplicates(events.map(matchup));
    const pairs = new Map();
    for (const g of events) {
      const id = g.canonical_event_id ?? null;
      if (!clear(g) || repeated.has(g.id) || duplicateGames.has(matchup(g)) ||
          (id !== null && (!name(id) || canon.has(id))) || !(clock(g.commence_time) > now) ||
          !name(g.home_team) || !name(g.away_team) || g.home_team === g.away_team) continue;
      const dup = duplicates(g.bookmakers.map(b => b.key));
      for (const b of g.bookmakers) {
        if (!name(b.key) || dup.has(b.key)) continue;
        const quote = market(b,g,now);
        if (quote) pairs.set(JSON.stringify([g.id,id,matchup(g),b.key]), {
          ...quote, id:g.id, game:g.away_team+' at '+g.home_team
        });
      }
    }
    return {now, pairs, events:events.length};
  }
  function compare(first, last) {
    if (!(last.now > first.now)) throw Error('Invalid time order');
    const rows = new Map();
    let count=0, later=0, changed=0, sides=0, backwards=0;
    for (const [k,p] of first.pairs) {
      const q=last.pairs.get(k);
      if (!q) continue;
      const delta=Number(p.home !== q.home)+Number(p.away !== q.away);
      const newer=Number(q.updated > p.updated);
      if (!rows.has(p.id)) rows.set(p.id,{game:p.game,count:0,later:0,changed:0});
      const row=rows.get(p.id);
      row.count++; count++; row.later+=newer; later+=newer;
      if (delta) {row.changed++; changed++;}
      if (q.updated < p.updated) backwards++;
      sides+=delta;
    }
    return {count,later,changed,sides,backwards,rows:[...rows.values()],
            firstOnly:first.pairs.size-count, lastOnly:last.pairs.size-count};
  }
  return {take,compare,endpoint};
})();

if (typeof module !== 'undefined' && module.exports) module.exports=priceCheck;

if (typeof document !== 'undefined') {
  const $=id=>document.getElementById(id);
  const one=$('one'), two=$('two'), reset=$('reset'), status=$('status'), results=$('results');
  const table=results.querySelector('tbody');
  const time=t=>new Date(t).toISOString().replace('T',' ').slice(0,19)+' UTC';
  let baseline=null, busy=false, done=false, version=0, controller;
  function buttons() {
    one.disabled=busy || !!baseline;
    two.disabled=busy || !baseline || done;
    reset.disabled=!busy && !baseline;
  }
  function render(second) {
    const d=priceCheck.compare(baseline,second);
    status.textContent='First   '+time(baseline.now)+'\nSecond   '+time(second.now);
    $('summary').textContent=d.count ?
      d.changed+' of '+d.count+' matched pairs had different prices. '+d.later+' had a newer market timestamp.' :
      'No matching pairs. Price movement is unknown.';
    table.replaceChildren();
    results.querySelector('table').hidden=!d.count;
    for (const row of d.rows) {
      const tr=table.insertRow();
      for (const value of [row.game,row.count,row.later,row.changed]) tr.insertCell().textContent=String(value);
    }
    $('limits').textContent=d.firstOnly+' eligible pairs appeared only in the first reading and '+d.lastOnly+
      ' only in the second. '+(d.backwards ? d.backwards+' timestamps moved backwards. ' : '')+
      'These two observations cannot show intervening changes or how quickly the sportsbook updated.';
    results.hidden=false;
    done=true;
  }
  async function check() {
    if (busy || done) return;
    const token=++version;
    const request=new AbortController();
    controller=request;
    busy=true; buttons();
    const timer=setTimeout(()=>request.abort(),12000);
    status.textContent='Reading the public NBA preview…';
    try {
      const r=await fetch(priceCheck.endpoint,{signal:request.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
      if (token !== version) return;
      if (r.status === 429) {
        status.textContent='Rate limit reached. Stop and try later. No automatic retry.';
        return;
      }
      if (r.status !== 200 || !/^application\/json(?:\s*;|$)/i.test(r.headers.get('content-type')||'')) throw Error('Unexpected response');
      const raw=await r.text();
      if (token !== version) return;
      if (request.signal.aborted || !raw.length || raw.length>1500000) throw Error('Incomplete response');
      const received=Date.now();
      const sample=priceCheck.take(JSON.parse(raw),received);
      if (!sample.pairs.size) {
        status.textContent=(sample.events ? 'No eligible pregame pairs in this response.' : 'The preview returned zero events.')+
          ' Price movement is unknown.'+(baseline ? ' Your first reading is still here.' : '');
      } else if (baseline) render(sample);
      else {
        baseline=sample;
        status.textContent='First reading at '+time(sample.now)+' · '+sample.pairs.size+' eligible pairs. Take the second reading when ready.';
      }
    } catch {
      if (token===version) status.textContent='Could not verify this reading. Price movement is unknown.'+
        (baseline ? ' Your first reading is still here.' : '');
    } finally {
      clearTimeout(timer);
      if (token===version) {busy=false; buttons();}
    }
  }
  one.addEventListener('click',check);
  two.addEventListener('click',check);
  reset.addEventListener('click',()=>{
    ++version; controller?.abort(); busy=false; baseline=null; done=false;
    table.replaceChildren(); results.hidden=true;
    $('summary').textContent=$('limits').textContent='';
    status.textContent='Readings cleared. Start when ready.'; buttons();
  });
  status.textContent='Ready. No request until you take a reading.';
  buttons();
}
