import {endpoint, inspect} from './compare.mjs';

const byId = id => document.getElementById(id);
const body = byId('results');
const status = byId('status');
const summary = byId('summary');
const live = byId('fetch-board');
const example = byId('show-example');
const save = byId('download');
const table = byId('result-table');
let active;
let report;
const labels = {pair:'Two prices', incomplete:'Incomplete', absent:'Absent', unknown:'Unknown'};

function display(result, mode, received) {
  const fragment = document.createDocumentFragment();
  for (const row of result.rows) {
    const tr = document.createElement('tr');
    const values = [row.away + ' at ' + row.home, labels[row.state],
      row.away_price, row.home_price, row.market_last_update];
    for (const [index, value] of values.entries()) {
      const td = document.createElement('td');
      if (index === 1) {
        const label = document.createElement('strong');
        label.textContent = value;
        const detail = document.createElement('small');
        detail.textContent = row.detail;
        td.append(label, detail);
      } else {
        td.textContent = value == null ? '—' : typeof value === 'number' && value > 0 ? '+' + value : value;
      }
      tr.append(td);
    }
    fragment.append(tr);
  }
  body.replaceChildren(fragment);
  table.hidden = !result.rows.length;
  summary.textContent = result.rows.length
    ? result.events_with_pairs + ' of ' + result.returned_events + ' returned games show both team prices.'
    : 'The preview returned 0 events. There were no games to check.';
  status.textContent = mode === 'fictional' ? 'Fictional example' : 'Public NBA response received ' + received;
  report = {...result, mode, endpoint: mode === 'public' ? endpoint : null, received_at:received};
  save.disabled = false;
}

function clearResult() {
  report = null;
  save.disabled = true;
  table.hidden = true;
  body.replaceChildren();
  summary.textContent = '';
}

async function read(mode) {
  active?.abort();
  const controller = new AbortController();
  active = controller;
  clearResult();
  live.disabled = mode === 'public';
  status.textContent = mode === 'public' ? 'Reading one public NBA response…' : 'Opening the fictional example…';
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const response = await fetch(mode === 'public' ? endpoint : './example.json', {
      credentials:'omit', cache:'no-store', referrerPolicy:'no-referrer', signal:controller.signal
    });
    if (!response.ok) throw new Error('HTTP ' + response.status + '. The result is unknown.');
    const payload = await response.json();
    const received = mode === 'public' ? new Date().toISOString() : null;
    if (active === controller) display(inspect(payload), mode, received);
  } catch (err) {
    if (active === controller) {
      status.textContent = 'Could not read the ' + (mode === 'public' ? 'public response' : 'example') + '.';
      summary.textContent = controller.signal.aborted ? 'The request timed out. The result is unknown.' :
        err instanceof SyntaxError ? 'The response was not JSON. The result is unknown.' :
        (err.message || 'Read failed.') + (err.message?.includes('unknown') ? '' : ' The result is unknown.');
    }
  } finally {
    clearTimeout(timer);
    if (active === controller) live.disabled = false;
  }
}
live.addEventListener('click', () => read('public'));
example.addEventListener('click', () => read('fictional'));
save.addEventListener('click', () => {
  if (!report) return;
  const blob = new Blob([JSON.stringify(report, null, 2) + '\n'], {type:'application/json'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'fanduel-nba-' + report.mode + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
live.disabled = false;
example.disabled = false;
read('fictional');
