// Inspect one key in the public regional report. No game or plan is queried.
const key = 'betrivers_ca';
const includesKey = list => Array.isArray(list) &&
  list.every(k => typeof k === 'string' && k.trim() !== '') &&
  new Set(list).size === list.length && list.includes(key);

export function checkCanada(report, now = Date.now()) {
  if (report?.error || report?.evidence?.available !== true ||
      report.evidence.window_hours !== 24 || !Array.isArray(report.regions) ||
      typeof report.as_of !== 'string' || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d)$/.test(report.as_of)) return null;
  const stamp = Date.parse(report.as_of);
  if (!Number.isFinite(stamp) || !Number.isFinite(now) || stamp > now + 60000 ||
      now - stamp > 15 * 60 * 1000) return null;
  const regions = report.regions.filter(r => r?.key === 'ca');
  if (regions.length !== 1) return null;
  const ca = regions[0];
  if (!includesKey(ca.odds_filter_books) || !includesKey(ca.h2h_only_books) ||
      !includesKey(ca.active_books) || !Array.isArray(ca.books_detail)) return null;
  for (const list of [ca.paused_books, ca.retired_books, ca.unknown_books, ca.not_yet_integrated_books]) {
    if (!Array.isArray(list) || list.includes(key)) return null;
  }
  const records = ca.books_detail.filter(b => b?.key === key);
  if (records.length !== 1 || records[0].status !== 'active' ||
      !Number.isSafeInteger(records[0].rows_24h) || records[0].rows_24h < 1) return null;
  return new Date(stamp).toISOString().slice(0, 16).replace('T', ' ') + ' UTC';
}

if (typeof document !== 'undefined') {
  const endpoint = 'https://parlay-api.com/v1/meta/regions';
  const blocks = [...document.querySelectorAll('[data-canada]')];
  const buttons = blocks.map(el => el.querySelector('button'));
  function show(state, stamp) {
    for (const el of blocks) {
      const text = el.querySelector('[role="status"]');
      text.textContent = (stamp ? stamp + ' · ' : '') + text.dataset[state];
    }
  }
  async function refresh() {
    if (buttons.some(b => b.disabled)) return;
    buttons.forEach(b => { b.disabled = true; });
    show('loading');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      const res = await fetch(endpoint, {credentials:'omit', cache:'no-store',
        redirect:'error', referrerPolicy:'no-referrer', signal:controller.signal});
      const stamp = res.status === 200 ? checkCanada(await res.json()) : null;
      show(stamp ? 'confirmed' : 'unknown', stamp);
    } catch {
      show('unknown');
    } finally {
      clearTimeout(timer);
      buttons.forEach(b => { b.disabled = false; });
    }
  }
  buttons.forEach(b => {
    b.addEventListener('click', refresh);
    b.hidden = false;
  });
}
