import {check,tool} from './coverage.js';
const el = id => document.getElementById(id);
const set = (id,text) => { el(id).textContent = text; };
const fmt = (d,month='short') => new Date(d+'T00:00:00Z').toLocaleDateString('en-US',{month,day:'numeric',year:'numeric',timeZone:'UTC'});
const text = (id) => el(id).selectedOptions[0].text;
const scope = () => text('league')+' · '+text('book');
let current;
function reset(stamp,heading,detail) {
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
