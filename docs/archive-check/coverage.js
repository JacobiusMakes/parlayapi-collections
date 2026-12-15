const sports = {NBA: 'basketball_nba', NFL: 'americanfootball_nfl', NHL: 'icehockey_nhl', MLB: 'baseball_mlb'};
const books = ['draftkings', 'fanduel', 'betmgm', 'caesars'];
const validDate = d => {
  if (typeof d !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d) || d < '1900-01-01') return false;
  const ms = Date.parse(d + 'T00:00:00Z');
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0,10) === d;
};
function parameters(x) {
  if (!x || typeof x !== 'object' || Array.isArray(x) || Object.keys(x).length !== 3 ||
      !['league','source','date'].every(k => Object.hasOwn(x,k)) ||
      !Object.keys(sports).includes(x.league) || !books.includes(x.source) || !validDate(x.date)) return null;
  const sport_key = sports[x.league];
  const query = new URLSearchParams({sport_key, source: x.source});
  return {league:x.league, source:x.source, date:x.date, sport_key,
          url:'https://parlay-api.com/v1/historical/coverage?' + query};
}
function assess(x, value) {
  const {summary:s, filters_applied:f, coverage_scope:c, by_source:b, by_sport:g} = value;
  const n = s.total_rows, start = s.earliest_date, end = s.latest_date;
  const bad = () => { throw new Error('Unverified coverage'); };
  if (f.source !== x.source || f.sport_key !== x.sport_key || f.min_rows !== null ||
      c.counts_and_dates !== 'sport_source_intersection' || !Number.isSafeInteger(n) || n < 0 ||
      !Array.isArray(b) || !Array.isArray(g)) bad();
  if (n === 0) {
    if (s.distinct_sources !== 0 || s.sports_covered !== 0 || b.length || g.length ||
        ![null,''].includes(start) || ![null,''].includes(end)) bad();
    return {...x, status:'no_rows', rows:0, first:null, last:null,
      limits:'Zero rows reported for these exact filters. Other source keys may differ.'};
  }
  if (!validDate(start) || !validDate(end) || start > end || s.distinct_sources !== 1 ||
      s.sports_covered !== 1 || g.length !== 1 || b.length !== 1 || g[0].sources !== 1 ||
      b[0].sports !== 1 || b[0].source !== x.source || g[0].sport_key !== x.sport_key ||
      ![g[0],b[0]].every(r => r.rows === n && r.first_d === start && r.last_d === end)) bad();
  const status = x.date < start ? 'before_range' : x.date > end ? 'after_range' : 'within_range_unverified';
  const days = status === 'within_range_unverified' ? 0 :
    Math.abs(Date.parse(x.date) - Date.parse(status === 'before_range' ? start : end)) / 86400000;
  return {...x, status, rows:n, first:start, last:end, days_outside:days,
    limits:'Reported bounds only. Dates can have gaps. A game, priced market, specific line and account access remain unverified.'};
}

export async function check(input, signal, request = fetch) {
  const x = parameters(input);
  if (!x) return {status:'unknown',error:'Choose a listed league, source and a valid YYYY-MM-DD date.'};
  const stop = new AbortController();
  const cancel = () => stop.abort();
  if (signal?.aborted) return {status:'unknown',error:'Cancelled.'};
  signal?.addEventListener('abort',cancel,{once:true});
  const timer = setTimeout(cancel,10000);
  try {
    const response = await request(x.url,{credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
      cache:'no-store',signal:stop.signal});
    if (response.status === 429) return {status:'unknown',error:'Rate limited. Wait before checking again. No retry was sent.'};
    if (response.status !== 200 || !/^application\/json\b/i.test(response.headers.get('content-type') || '') ||
        ['x-result-degraded','x-parlay-stale'].some(key => ![null,'false','0'].includes(response.headers.get(key)))) {
      throw new Error('No reliable result');
    }
    const data = await response.json();
    if (stop.signal.aborted) throw new Error('Cancelled');
    return assess(x,data);
  } catch {
    return {status:'unknown',error:'Could not verify the response. Coverage is unknown.'};
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort',cancel);
  }
}

export const tool = {
  name:'check_sportsbook_archive',
  description:'Check whether a UTC game date falls outside the reported ParlayAPI archive range for one exact sportsbook source. Returns bounds and row count. A date inside the range still needs a priced sample. One public read, no API key.',
  inputSchema:{type:'object',additionalProperties:false,required:['league','source','date'],properties:{
    league:{type:'string',enum:Object.keys(sports)},source:{type:'string',enum:books},
    date:{type:'string',description:'UTC game date in YYYY-MM-DD format, 1900 or later.'}
  }},
  annotations:{readOnlyHint:true},
  execute:(input,context) => check(input,context?.signal)
};
