import {demo} from './one-board.mjs';
const root = document.querySelector('#board-check');
const result = root.querySelector('output');
const grid = root.querySelector('ol');
const buttons = [...root.querySelectorAll('button')];
let serial = 0;
async function show(scenario) {
  const attempt = ++serial;
  for (const b of buttons) b.setAttribute('aria-pressed', String(b.value === scenario));
  grid.replaceChildren();
  result.textContent = 'Checking the sample…';
  try {
    const {ids, matched, repeated, reads} = await demo(scenario);
    if (attempt !== serial) return;
    const nodes = ids.map((id, i) => {
      const item = document.createElement('li');
      item.textContent = matched[i] === id ? '✓ ' + (i + 1) : (i + 1) + ' absent';
      if (!matched[i]) item.className = 'gap';
      return item;
    });
    grid.replaceChildren(...nodes);
    result.textContent = repeated + ' reads → ' + reads + ' read. ' +
      (matched.every(Boolean) ? 'All 12 games matched in card order.' :
       '11 games matched. Card 7 stays empty.');
  } catch (e) {
    if (attempt !== serial) return;
    result.textContent = scenario === 'duplicate' && e.message === 'Invalid or duplicate game ID'
      ? 'Duplicate ID. The shared lookup rejected the board before drawing any cards.'
      : 'The check could not finish. No cards shown.';
  }
}
for (const choice of buttons) choice.addEventListener('click', () => show(choice.value));
root.querySelector('[role="group"]').hidden = false;
show('full');
