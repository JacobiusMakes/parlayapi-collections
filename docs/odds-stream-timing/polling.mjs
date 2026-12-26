// A single fictional price, sampled on the minute [0, 60).
export function sample(interval, offset) {
  if (![5, 15, 60].includes(interval) || !Number.isInteger(offset) ||
      offset < 0 || offset >= interval) throw new RangeError('Invalid schedule');
  const rows = [];
  for (let at = offset; at < 60; at += interval) {
    rows.push({at, price: at >= 19 && at < 27 ? 105 : -115});
  }
  return rows;
}

export function starts(interval) {
  sample(interval, 0);
  return Array.from({length: interval}, (_, i) => i)
    .filter(i => sample(interval, i).some(row => row.price === 105));
}

// One US NBA moneyline call per check, repeated for 20 nights.
// All three intervals divide both windows evenly, including a shifted start.
export function windowBudget(interval, minutes) {
  if (![5, 15, 60].includes(interval) || ![30, 240].includes(minutes)) {
    throw new RangeError('Unsupported polling window');
  }
  const total = minutes * 60 / interval * 20;
  const [plan, cap, dollars] = [
    ['Free', 1000, 0], ['Starter', 20000, 5], ['Pro', 100000, 20],
  ].find(([, credits]) => total <= credits);
  const link = new URL('https://parlay-api.com/signup');
  if (dollars) {
    link.searchParams.set('tier', plan.toLowerCase());
    link.searchParams.set('billing_interval', 'month');
  }
  link.searchParams.set('utm_source', 'github_pages');
  link.searchParams.set('utm_medium', 'developer_tool');
  link.searchParams.set('utm_campaign', 'nba_poll_window');
  link.searchParams.set('utm_content', interval + 's_' + minutes + 'm');
  return {total, plan, cap, dollars, href: link.href};
}

function renderBudget(root, interval) {
  const budget = root.querySelector('#poll-budget');
  if (!budget) return;
  const num = n => n.toLocaleString('en-US');
  budget.querySelector('h3').textContent = 'Checking every ' + interval + ' seconds';
  for (const el of budget.querySelectorAll('[data-minutes]')) {
    const b = windowBudget(interval, Number(el.dataset.minutes));
    el.querySelector('strong').textContent = num(b.total) + ' credits';
    el.querySelector('small').textContent = num(b.cap - b.total) + ' of ' + num(b.cap) + ' left';
    const link = el.querySelector('a');
    link.textContent = b.dollars ? b.plan + ' · $' + b.dollars + '/month' : 'Start free · No card';
    link.href = b.href;
    link.setAttribute('aria-label', link.textContent + ' for ' + el.querySelector('span').textContent);
  }
}

function mount(root) {
  const get = id => root.querySelector('#'+id);
  const slider = get('offset');
  const control = get('align');
  const interval = () => Number(root.querySelector('input[name="seconds"]:checked').value);
  const list = new Intl.ListFormat('en-US', {style: 'long', type: 'conjunction'});
  function show() {
    const step = interval();
    const offset = Number(slider.value);
    const rows = sample(step, offset);
    const hits = rows.filter(r => r.price === 105);
    const valid = starts(step);
    const times = hits.length ? hits : rows;
    const clock = list.format(times.map(r => String(r.at)));
    const verdict = hits.length
      ? hits.length + (hits.length === 1 ? ' check caught' : ' checks caught') + ' +105.'
      : rows.length === 1 ? 'The only check missed +105.' : 'All ' + rows.length + ' checks missed +105.';
    get('capture').textContent = verdict;
    get('observed').textContent = 'Your app saw ' + (hits.length ? '+105' : '−115') + ' at ' + clock
      + (times.length === 1 && times[0].at === 1 ? ' second.' : ' seconds.');
    get('checks').replaceChildren(...rows.map(({at, price}) => {
      const point = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      point.setAttribute('cx', (at / 60 * 100) + '%');
      point.setAttribute('cy', price === 105 ? '15%' : '85%');
      point.setAttribute('r', 5);
      return point;
    }));
    const description = offset + (offset === 1 ? ' second' : ' seconds');
    slider.setAttribute('aria-valuetext', description);
    get('start-value').textContent = offset + ' s';
    get('starts').textContent = valid.length + ' of ' + step + ' whole-second start times catch +105.';
    control.textContent = valid.length === step ? 'Try a slower schedule' : hits.length ? 'Show a miss' : 'Catch the move';
  }
  function changeRate() {
    renderBudget(root, interval());
    slider.max = interval() - 1;
    slider.value = 0;
    show();
  }
  control.addEventListener('click', () => {
    const valid = starts(interval());
    if (valid.length === interval()) {
      root.querySelector('input[value="15"]').checked = true;
      changeRate();
    } else {
      slider.value = valid.includes(Number(slider.value)) ? 0 : valid[0];
      show();
    }
  });
  root.querySelector('fieldset').addEventListener('change', changeRate);
  slider.addEventListener('input', show);
  changeRate();
  get('poll-tools').hidden = false;
}

if (typeof document !== 'undefined') {
  const root = document.getElementById('polling');
  if (root) mount(root);
}
