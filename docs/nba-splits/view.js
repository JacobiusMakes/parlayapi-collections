'use strict';
(() => {
  const el = id => document.getElementById(id);
  const demo = el('contents').cloneNode(true);
  const cta = new URL(el('signup').href);
  if (new URL(location.href).searchParams.get('from') === 'menu') {
    cta.searchParams.set('utm_source','mac_menu');
    cta.searchParams.set('utm_content','plugin');
    el('signup').href = cta.href;
  }
  const node = (tag, text, cls) => {
    const n = document.createElement(tag);
    if (text !== undefined) n.textContent = text;
    if (cls) n.className = cls;
    return n;
  };
  let rows = [];
  const match = g => g.away + ' at ' + g.home;
  function display(g) {
    const title = node('h2',g.away + ' ');
    title.append(node('i','at'), ' ' + g.home, node('b', g.split?'Split':'No split'));
    const scores = node('div',undefined,'scores'), bar = node('div',undefined,'bar');
    bar.setAttribute('aria-hidden','true');
    for (const key of ['away','even','home']) {
      const n = g.counts[key], section = node('div');
      section.append(node('strong',n),key==='even'?' even':' favor '+g[key]);
      scores.append(section);
      const part = node('span');
      part.style.flex = String(n)+' 1 0px';
      bar.append(part);
    }
    const table = node('table'), head = table.createTHead().insertRow();
    for (const val of ['Sportsbook',g.away,g.home,'Updated']) head.append(node('th',val));
    table.createCaption().textContent = 'American prices and market updates in UTC';
    const body = table.createTBody();
    for (const r of g.rows) {
      const row = body.insertRow();
      row.append(node('th',r.book));
      for (const key of ['away','home']) row.append(node('td',nbaBoard.signed(r[key]).replace('-','−'),r.side===key?key:''));
      const t = nbaBoard.utc(r.updated);
      const cell = node('td',t.slice(6));
      cell.prepend(node('small',t.slice(0,5)));
      row.append(cell);
    }
    el('contents').replaceChildren(title,scores,bar,table);
    el('key').textContent = 'Scheduled '+nbaBoard.utc(g.start)+' UTC · Favorites highlighted';
  }
  el('game').onchange = () => display(rows[el('game').selectedIndex]);
  el('reset').onclick = () => {
    rows = [];
    el('contents').replaceWith(demo.cloneNode(true));
    el('mode').textContent = 'SAVED EXAMPLE';
    el('asof').textContent = '14 DEC 2026';
    el('key').textContent = 'Underlined prices mark favorites.';
    el('games').hidden = el('reset').hidden = true;
    el('notice').textContent = '';
    el('board').focus({preventScroll:true});
  };
  if (typeof nbaBoard === 'undefined') return;
  el('load').hidden = false;
  el('load').onclick = async () => {
    if (el('load').disabled) return;
    el('load').disabled = true;
    el('games').hidden = el('reset').hidden = true;
    el('game').replaceChildren();
    el('contents').replaceChildren();
    el('asof').textContent = el('key').textContent = '';
    el('notice').textContent = 'Checking the public sample…';
    el('mode').textContent = 'CHECKING';
    const res = await nbaBoard.read();
    rows = res.games || [];
    el('load').disabled = el('reset').hidden = false;
    el('asof').textContent = res.error ? '' : nbaBoard.utc(res.now)+' UTC';
    el('mode').textContent = res.error ? 'NO RESULT' : 'NBA SAMPLE';
    const count = rows.filter(g=>g.split).length;
    let msg = res.error || (res.total ? 'No games had two eligible books.' : 'The sample returned no events.');
    if (rows.length) {
      msg = rows.length+' of '+res.total+' games qualified. '+count+(count===1?' split.':' splits.');
      for (const g of rows) el('game').append(node('option',match(g)+(g.split?' · Split':'')));
      el('games').hidden = rows.length===1;
      display(rows[0]);
    } else {
      el('contents').append(node('p',msg));
    }
    el('notice').textContent = msg;
    el('board').focus({preventScroll:true});
    if (el('board').getBoundingClientRect().top > innerHeight * .35) el('board').scrollIntoView({block:'start'});
  };
})();
