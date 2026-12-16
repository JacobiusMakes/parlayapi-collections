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
