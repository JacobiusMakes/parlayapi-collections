// A point-in-time comparison only. Store one small projection in this tab.
import {inspect, payouts} from './check.mjs?v=pair9';

function instant(value) {
  if (typeof value!=='string') return null;
  const parts=/^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:(?:0\d|1[0-3]):[0-5]\d|14:00))$/.exec(value);
  if (!parts || !Number.isFinite(Date.parse(value)) ||
      new Date(parts[1]).toISOString().slice(0,10)!==parts[1]) return null;
  return Date.parse(value);
}

export function capture(board,sportKey,rival,receivedIso) {
  const received=instant(receivedIso);
  if (received===null || board?.demo!==true) return null;
  const {rows}=inspect(board,sportKey,rival);
  const games=Object.create(null);
  rows.forEach((row,i)=>{
    const event=board.events[i];
    const start=instant(event.commence_time);
    if (start===null || start<=received || !payouts(row)) return;
    if ('commence_time_reported' in event && event.commence_time_reported!==true) return;
    if (event.in_play || event.is_live || event.live ||
        ('status' in event && !['open','active','scheduled','upcoming','pregame'].includes(String(event.status).toLowerCase()))) return;
    if (row.quotes.some(q=>{
      const age=received-Date.parse(q.updated);
      return age<0 || age>15*60*1000;
    })) return;
    const quotes=Object.freeze(row.quotes.map(q=>Object.freeze({...q})));
    games[row.id]=Object.freeze({
      start,canonical:event.canonical_event_id??null,away:row.away,home:row.home,quotes
    });
  });
  return Object.freeze({sportKey,rival,receivedIso,games:Object.freeze(games)});
}

export function movement(previous,current,eventId) {
  if (!previous || !current || previous.sportKey!==current.sportKey || previous.rival!==current.rival ||
      Date.parse(previous.receivedIso)>=Date.parse(current.receivedIso)) return null;
  const a=previous.games[eventId], b=current.games[eventId];
  if (!a || !b || a.start!==b.start || a.canonical!==b.canonical || a.away!==b.away || a.home!==b.home) return null;
  const changes=[];
  let evenMoney=false;
  for (const side of ['away','home']) {
    for (let i=0;i<2;i++) {
      const first=a.quotes[i], second=b.quotes[i];
      const from=first[side],to=second[side];
      const order=Date.parse(second.updated)-Date.parse(first.updated);
      if (order<0) return null;
      // Both +100 and -100 return twice the stake. Keep the source
      // signs in the snapshot, but compare economic changes separately.
      if (from!==to && Math.abs(from)===100 && Math.abs(to)===100) {
        evenMoney=true;
        continue;
      }
      if (!order && from!==to) return null;
      if (from!==to) changes.push({team:a[side],book:i ? current.rival : 'draftkings',from,to});
    }
  }
  const result={before:previous.receivedIso,after:current.receivedIso,changes};
  if (evenMoney) result.evenMoney=true;
  return result;
}

export function pickComparison(ordered,totals,changes) {
  // A new game can appear ahead of the game that was just checked.
  return ordered.find(row=>totals.get(row) && changes.get(row)) ??
    ordered.find(row=>totals.get(row));
}

export function schedules(pairedURL,league,repeat=true) {
  // Start from the fixed campaign link. Never pass along a game or a quote.
  const free=new URL(pairedURL);
  const params=free.searchParams;
  const project=new URL(league.next,free);
  for(const [key,value] of Object.entries({interval:15,hours:6,days:30,live:0}))
    project.searchParams.set(key,value);
  params.set('next',project.pathname+project.search+project.hash);
  const directory=params.get('utm_medium')==='directory' && params.get('utm_campaign')==='two_book_sample';
  const label=directory ? 'directory_'+league.code : params.get('utm_content').replace(/^pair_/,'');
  if(repeat) params.set('utm_content','repeat_'+label);
  const paid=new URL(free);
  paid.searchParams.delete('next');
  paid.searchParams.set('tier','starter');
  paid.searchParams.set('billing_interval','month');
  paid.searchParams.set('utm_content',(repeat ? 'monthly_' : 'first_monthly_')+label);
  return {free:free.href,paid:paid.href};
}

// UTC minute ticks in [start - 60 min, start). A single league request
// serves all overlapping games. Require explicit start provenance here.
export function windowBudget(events,receivedIso) {
  const received=instant(receivedIso);
  if (received===null || !events.length) return null;
  const ticks=new Set();
  for (const event of events) {
    const start=instant(event.commence_time);
    if (event.commence_time_reported!==true || start===null || start>received) return null;
    const end=Math.ceil(start/60000);
    for(let i=end-60;i<end;i++) ticks.add(i);
  }
  return {minutes:ticks.size,hours:Math.ceil(ticks.size/60)};
}

export function budgetLink(league,hours,base) {
  // base is the fixed signup template for this entry, never the page URL.
  const origin=base.searchParams;
  const url=new URL('/playground#plan',base);
  url.search=new URLSearchParams({
    sport:league.key,markets:'h2h',interval:1,hours,days:20,live:0,
    utm_source:origin.get('utm_source'),utm_medium:origin.get('utm_medium'),
    utm_campaign:'two_book_windows',utm_content:origin.get('utm_content')+'_'+league.code
  });
  return url;
}
