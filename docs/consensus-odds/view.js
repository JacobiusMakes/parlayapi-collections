/* global nbaBoard, compareBooks */
'use strict';
(() => {
  if (typeof nbaBoard === 'undefined' || typeof compareBooks !== 'function') return;
  const byId = id => document.getElementById(id);
  const read = byId('read'), note = byId('notice'), games = byId('games');
  const node = (tag, text) => {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    return el;
  };
  function gap(n) {
    if (Math.abs(n) < 0.005) return '0.00';
    return (n > 0 ? '+' : '−') + Math.abs(n).toFixed(2);
  }
  function panel(g) {
    const box = node('section');
    box.className = 'match';
    box.append(node('h3',g.away + ' at ' + g.home), node('p','Scheduled ' +
      nbaBoard.utc(g.start) + ' UTC · ' + g.rows.length + ' books'));
    const list = node('ul');
    for (const r of compareBooks(g.rows)) {
      const li = node('li'), details = node('div'), name = node('strong',r.book);
      details.append(name, node('small','Market update ' + nbaBoard.utc(r.updated) + ' UTC'));
      const prices = node('div',g.away + ' ' + nbaBoard.signed(r.away) + ' / ' +
        g.home + ' ' + nbaBoard.signed(r.home));
      prices.append(node('small',g.away + ' ' + r.awayPct.toFixed(2) +
        '% vs ' + r.otherPct.toFixed(2) + '% at other books (median)'));
      const pts = node('b',gap(r.gapPoints) + ' pp');
      li.append(details, prices, pts);
      list.append(li);
    }
    box.append(list);
    return box;
  }
  read.addEventListener('click',async () => {
    if (read.disabled) return;
    read.disabled = true;
    games.replaceChildren();
    note.textContent = 'Reading the NBA sample…';
    try {
      const result = await nbaBoard.read();
      if (result.error) { note.textContent = result.error; return; }
      const eligible = result.games.filter(g => g.rows.length >= 3);
      const when = new Date(result.now).toISOString().slice(0,19).replace('T',' ') + ' UTC';
      note.textContent = 'Checked ' + when + ' · ' +
        (!result.total ? 'The preview returned zero events.' :
          !eligible.length ? 'No event had three eligible books among ' + result.total + ' returned.' :
          eligible.length + ' of ' + result.total + ' returned events qualified. Times below are month-day, UTC.');
      games.replaceChildren(...eligible.map(panel));
    } catch {
      note.textContent = 'Could not compare this sample.';
    } finally {
      read.disabled = false;
    }
  });
  read.hidden = false;
})();
