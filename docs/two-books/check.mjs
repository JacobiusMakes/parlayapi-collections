const leagues=new Map([
  ['nba','basketball_nba'],
  ['nfl','americanfootball_nfl'],
  ['nhl','icehockey_nhl']
]);

export function selection(code) {
  if(!leagues.has(code)) throw Error('Unsupported league.');
  const key=leagues.get(code);
  return {
    code, label:code.toUpperCase(), key,
    endpoint:'https://parlay-api.com/v1/try/'+key+'/odds',
    next:'/playground?sport='+key+'&markets=h2h#project'
  };
}

export function initialLeague(query) {
  const values=new URLSearchParams(query).getAll('league');
  return selection(values.length===1 && leagues.has(values[0]) ? values[0] : 'nba');
}

// The browser uses a local fragment to find an exact event in the selected league.
// Do not send the identifier to the public endpoint, a signup form or the share link.
export function linkedGame(query, hash) {
  const chosen=new URLSearchParams(query).getAll('league');
  if(chosen.length!==1 || !leagues.has(chosen[0])) return null;
  return /^#game=([a-f0-9]{32})$/.exec(hash)?.[1] ?? null;
}

export const endpoint=selection('nba').endpoint;
export const books=['draftkings','fanduel'];
export const rivals=Object.freeze({fanduel:'FanDuel',betrivers:'BetRivers',betmgm:'BetMGM',caesars:'Caesars',bet365:'bet365'});
export function initialRival(query) {
  const values=new URLSearchParams(query).getAll('vs');
  if(!values.length) return 'fanduel';
  return values.length===1 && Object.hasOwn(rivals,values[0]) ? values[0] : null;
}
const sport='basketball_nba';
const text=v=>typeof v==='string' && v.trim().length>0;
const list=a=>Array.isArray(a) && a.every(v=>text(v?.key));
function clock(s) {
  if(typeof s!=='string') return null;
  const m=/^(\d{4}-\d\d-\d\d)T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)$/.exec(s);
  if(!m || !Number.isFinite(Date.parse(s)) || new Date(m[1]).toISOString().slice(0,10)!==m[1]) return null;
  return new Date(s).toISOString();
}

// Unknown settlement details cannot establish equivalent contracts.
// Suppress comparisons for explicit exceptions at any level of the quote.
function comparable(row) {
  if (!row || typeof row!=='object') return false;
  if ('includes_overtime' in row && row.includes_overtime!==true) return false;
  if (['period','period_key','regulation','settlement_type','scope','overtime','market_type',
       'market_scope','line','point','handicap','player'].some(k=>row[k]!=null)) return false;
  if (['regulation_only','draw_no_bet','is_alternate','suspended','is_suspended','withdrawn',
       'cancelled','closed','locked','is_locked','is_closed','removed','inactive','completed',
       'is_estimate','estimated','synthetic','is_stale','stale','delayed','is_delayed'].some(k=>row[k])) return false;
  if (['active','available','is_active','is_available','is_open'].some(k=>k in row && row[k]!==true)) return false;
  return !('status' in row) || ['open','active','scheduled','upcoming','pregame','live','in_play','inplay']
    .includes(String(row.status).toLowerCase());
}

function quote(event,key) {
  const unknown={state:'Unknown'};
  if (!list(event.bookmakers)) return unknown;
  const found=event.bookmakers.filter(b=>b.key===key);
  if (!found.length) return {state:'Book absent'};
  if (found.length!==1 || !list(found[0].markets)) return unknown;
  const lines=found[0].markets.filter(m=>m.key==='h2h');
  if (!lines.length) return {state:'No moneyline'};
  if (lines.length!==1) return unknown;
  const {outcomes,last_update}=lines[0];
  if (!Array.isArray(outcomes)) return unknown;
  if (outcomes.length!==2 || !outcomes.every(o=>Number.isSafeInteger(o?.price) && Math.abs(o.price)>=100))
    return {state:'Incomplete'};
  if (![event,found[0],lines[0],...outcomes].every(comparable)) return {state:'Check terms'};
  const away=outcomes.find(o=>o.name===event.away_team);
  const home=outcomes.find(o=>o.name===event.home_team);
  if (!home || !away) return {state:'Unmatched sides'};
  const updated=clock(last_update);
  return updated ? {state:'Pair', away:away.price, home:home.price, updated} : {state:'Check clock'};
}

// Preserve the original NBA-only default for existing imports.
export function inspect(board, expected=sport, rival='fanduel') {
  if(typeof rival!=='string' || !Object.hasOwn(rivals,rival)) throw Error('Unsupported comparison book.');
  if (![...leagues.values()].includes(expected)) throw Error('Unsupported league.');
  if (board?.sport_key!==expected || !Array.isArray(board.events) || board.events.length>5 ||
     ('events_returned' in board && board.events_returned!==board.events.length))
    throw Error('Unexpected league response.');
  const seen=new Set();
  const rows=board.events.map(e=>{
    if(e?.sport_key!==expected || !text(e.id) || seen.has(e.id.trim()) || !text(e.home_team) ||
       !text(e.away_team) || e.home_team.trim().toLowerCase()===e.away_team.trim().toLowerCase())
      throw Error('Ambiguous game.');
    seen.add(e.id.trim());
    const quotes=['draftkings',rival].map(key=>quote(e,key));
    return {rival,id:e.id,away:e.away_team,home:e.home_team,quotes,complete:quotes.every(q=>q.state==='Pair')};
  });
  return {rows,complete:rows.filter(r=>r.complete).length};
}

// Totals for a winning $100, in cents, in the same book order as inspect().
// Round each total before subtraction so the difference matches the display.
export function payouts(row) {
  if (!row.complete || row.quotes.length!==2 ||
      !row.quotes.every(q=>q.state==='Pair' && [q.home,q.away].every(
        p=>Number.isSafeInteger(p) && Math.abs(p)>=100 && Math.abs(p)<=5000
      ))) return null;
  const times=row.quotes.map(q=>Date.parse(q.updated));
  if (!times.every(Number.isFinite) || Math.abs(times[0]-times[1])>120000) return null;
  return ['away','home'].map(side=>{
    const prices=row.quotes.map(q=>q[side]);
    const cents=prices.map(p=>10000+(p>0 ? p*100 : Math.round(1000000 / -p)));
    return {team:row[side],prices,cents,difference:Math.abs(cents[0]-cents[1])};
  });
}

// Only compare complete rows produced by inspect(). Normalize within each book.
function implied(price) {
  return price < 0 ? -price / (100 - price) : 100 / (100 + price);
}

export function comparePair(row) {
  if (!row.complete) return null;
  const homeShares = row.quotes.map(({away, home}) => {
    const raw = implied(home);
    return raw / (raw + implied(away));
  });
  const [first, second] = row.quotes.map(q => Date.parse(q.updated));
  return {
    homeShares,
    gapPoints: 100 * Math.abs(homeShares[0] - homeShares[1]),
    clockGapMs: Math.abs(first - second)
  };
}

// Compare two market timestamps in one response. Never infer a refresh rate.
export function compareClocks(row) {
  if (!row.complete) return null;
  const [dk, other] = row.quotes.map(q => Date.parse(q.updated));
  if (!Number.isFinite(dk) || !Number.isFinite(other)) return null;
  if (dk === other) return 'Both books report the same market timestamp.';
  const otherName = rivals[row.rival ?? 'fanduel'];
  const [first, second] = dk < other ? ['DraftKings', otherName] : [otherName, 'DraftKings'];
  const ms = Math.abs(dk - other);
  const hours = Math.floor(ms / 3600000);
  const minutes = Math.floor(ms / 60000) % 60;
  const seconds = (ms % 60000) / 1000;
  const units = [];
  if (hours) units.push(hours + ' h');
  if (minutes) units.push(minutes + ' min');
  if (seconds) units.push(seconds + ' s');
  return first + ' market timestamp is ' + units.join(' ') + ' earlier than the one from ' + second + '.';
}

export const example={
  sport_key:sport, events_returned:2, events:[
    {sport_key:sport,id:'fictional-1',away_team:'Bay Comets',home_team:'Lake Owls',
      bookmakers:books.map((key,i)=>({key,markets:[{key:'h2h',last_update:i?'2026-01-10T19:02:16Z':'2026-01-10T19:02:11Z',
        outcomes:[{name:'Lake Owls',price:i?-150:-145},{name:'Bay Comets',price:i?130:125}]}]}))},
    {sport_key:sport,id:'fictional-2',away_team:'Ridge Hawks',home_team:'Port Waves',bookmakers:[]}
  ]
};
