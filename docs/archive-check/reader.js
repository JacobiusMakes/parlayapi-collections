import {budget} from './budget.js';
import {check,tool} from './coverage.js';
const el = id => document.getElementById(id);
const set = (id,text) => { el(id).textContent = text; };
const fmt = (d,month='short') => new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{month,day:'numeric',year:'numeric',timeZone:'UTC'});
const text = (id) => el(id).selectedOptions[0].text;
const scope = () => text('league')+' · '+text('book');
let lastCheck;
// Only the optional monthly link carries a fixed label. Never pass referrer text.
function monthlyEntry(href) {
  if (!href || !document.getElementById('plan-source-note')) return href;
  try {
    const from = new URL(document.referrer);
    if (from.protocol !== 'https:' || from.username || from.password) return href;
    const google = from.origin === 'https://www.google.com' &&
      (from.pathname === '/' || from.pathname === '/search');
    const directory = from.origin === 'https://jacobiusmakes.github.io' &&
      from.pathname === '/awesome-sports-betting-data/compare-odds-feeds/';
    if (!google && !directory) return href;
    const link = new URL(href);
    const content = link.searchParams.get('utm_content');
    if (link.origin !== 'https://parlay-api.com' || link.pathname !== '/signup' ||
        link.searchParams.get('billing_interval') !== 'month' ||
        !/^monthly_(starter|pro|business|enterprise|scale)$/.test(content) ||
        content !== 'monthly_' + link.searchParams.get('tier')) return href;
    link.searchParams.set('utm_content', (google ? 'gref_' : 'trial_') + content);
    return link.href;
  } catch { return href; }
}

function showEstimate(result) {
  const link = el('monthly');
  link.hidden = true;
  link.removeAttribute('href');
  link.textContent = '';
  lastCheck = result;
  const now = Date.now();
  const plan = budget(result, now);
  set('range','');
  set('limit','');
  set('shorter','');
  if (!plan) {
    set('amount', result ? 'No estimate for this date' : 'Check your start date above');
    return;
  }
  const dates = plan.requests === 1 ? '1 date' : plan.requests.toLocaleString('en-US') + ' dates';
  set('amount', dates + ' · up to ' + plan.credits.toLocaleString('en-US') + ' credits');
  set('range', result.date + ' through ' + plan.through + '. One request per calendar date, including days without games.' +
    (plan.through === new Date(now).toISOString().slice(0,10) ? ' Today may be incomplete.' : ''));
  if (!plan.name) {
    set('limit','Older than every listed window. Ask about access before choosing a plan.');
    return;
  }
  if (plan.nearLimit) {
    set('limit','The earliest date is about to leave the ' + plan.name + ' window. Recheck before choosing a plan.');
    return;
  }
  set('limit', (plan.name === 'Free' ? 'The Free window reaches this date.' :
    plan.name + ' is the first listed plan that reaches this date.') +
    ' Up to ' + plan.hours.toLocaleString('en-US') + ' hours as of ' +
    new Date(now).toISOString().slice(0,16).replace('T',' ') + ' UTC.');
  if (plan.shorter) {
    set('shorter','Flexible start? ' + plan.shorter.name + ' reaches back to ' + plan.shorter.from + ' at this check.');
  }
  if (plan.link) {
    link.href = monthlyEntry(plan.link);
    link.textContent = 'View ' + plan.name + ' monthly signup ↗';
    link.hidden = false;
  }
}
el('monthly').addEventListener('click', e => {
  const previous = el('monthly').getAttribute('href');
  if (!previous || monthlyEntry(budget(lastCheck, Date.now())?.link) !== previous) {
    e.preventDefault();
    changed();
  }
});
window.addEventListener('pageshow', e => { if (e.persisted) changed(); });
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && lastCheck) showEstimate(lastCheck);
});
let current;
function reset(stamp,heading,detail) {
  showEstimate(null);
  set('scope',scope());
  set('stamp',stamp);
  set('verdict',heading);
  set('explain',detail);
  el('stats').hidden = el('raw').hidden = true;
  el('raw').removeAttribute('href');
}
function changed() {
  current?.abort();
  current = null;
  el('run').disabled = false;
  reset('Ready','Check a new date','Run the check to see the range for your selection.');
}
el('check').addEventListener('input',changed);
el('check').addEventListener('change',changed);
el('check').addEventListener('submit',async e => {
  e.preventDefault();
  if (current) return;
  current = new AbortController();
  const active = current;
  el('run').disabled = true;
  reset('Reading','Checking the archive…','Waiting for the dates and row count.');
  const r = await check({league:el('league').value,source:el('book').value,date:el('date').value},active.signal);
  if (current !== active) return;
  current = null;
  el('run').disabled = false;
  showEstimate(r);
  if (r.status === 'unknown') {
    reset('No result','Coverage unknown',r.error);
    return;
  }
  set('stamp','Checked '+new Date().toISOString().slice(11,19)+' UTC');
  el('raw').href = r.url;
  el('raw').hidden = false;
  if (r.status === 'no_rows') {
    set('verdict','No rows reported');
    set('explain',r.limits);
    return;
  }
  const before = r.status === 'before_range';
  const d = r.days_outside;
  set('verdict',d ? 'Outside the range' : 'Inside the range');
  set('explain',fmt(r.date,'long')+(d ?
    ' falls '+d+(d===1?' day':' days')+(before?' before the first':' after the last')+' game date reported for this source.' :
    ' is within the reported bounds. Check a sample to verify the game and market.'));
  set('first',fmt(r.first));
  set('last',fmt(r.last));
  set('rows',r.rows.toLocaleString('en-US'));
  el('stats').hidden = false;
});
for (const button of document.querySelectorAll('[data-days]')) {
  button.addEventListener('click', () => {
    el('date').value = new Date(Date.now() - Number(button.dataset.days) * 86400000).toISOString().slice(0,10);
    changed();
  });
}
document.querySelector('.shortcuts').hidden = false;
for (const field of ['league','book','date','run']) el(field).disabled = false;
if (el('league').value !== 'NHL' || el('book').value !== 'fanduel' || el('date').value !== '2026-04-18') changed();
try {
  if (document.modelContext?.registerTool) {
    await document.modelContext.registerTool(tool);
    set('support','WebMCP tool registered on this page. A compatible assistant can call check_sportsbook_archive for one league, source and game date.');
  }
} catch {
  // The form and JSON links also work without WebMCP.
}
