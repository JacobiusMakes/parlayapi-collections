'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const sample = {
    schema: 'parlay-odds-timer-1', mode: 'example', connected_ms: 210,
    snapshot_price_ms: 680, update_price_ms: 8200, heartbeats: 1,
    partial_snapshot: true, end_ms: 8200, stop: 'update'
  };
  const still = {...sample, snapshot_price_ms: null, update_price_ms: null,
    heartbeats: 5, end_ms: 30000, stop: 'window'};
  const reasons = {
    update: 'First qualifying update received.', window: 'Observation window ended.',
    eof: 'Connection ended.', server_closed: 'The server closed this stream.',
    frame_limit: 'The 200-event limit stopped the test.', byte_limit: 'The local size limit stopped the test.'
  };
  const ms = n => Number.isSafeInteger(n) && n >= 0;
  function valid(v) {
    if (!v || Object.keys(v).length !== Object.keys(sample).length ||
        !Object.keys(sample).every(k => Object.hasOwn(v, k)) ||
        v.schema !== sample.schema || !['live', 'example'].includes(v.mode) ||
        typeof v.partial_snapshot !== 'boolean' || !ms(v.heartbeats) ||
        !ms(v.end_ms) || !Object.keys(reasons).includes(v.stop)) return false;
    const {connected_ms:c, snapshot_price_ms:s, update_price_ms:u} = v;
    if (![c,s,u].every(n => n === null || (ms(n) && n <= v.end_ms && n < 30000))) return false;
    if (c === null && (s !== null || u !== null || v.heartbeats || v.partial_snapshot)) return false;
    if (s !== null && s < c) return false;
    if ((v.stop === 'window') !== (v.end_ms >= 30000)) return false;
    return v.stop === 'update' ? u === v.end_ms : u === null;
  }
  function seconds(n) {
    if (n === null) return 'Unseen';
    if (n < 100) return n + ' ms';
    return (n / 1000).toFixed(n % 10 ? 3 : 2) + ' s';
  }
  const file = byId('file'), feedback = byId('feedback');
  let revision = 0;
  function show(v, example) {
    byId('mode').textContent = v.mode === 'live' ? 'Imported report' : 'Fictional example';
    byId('big').textContent = seconds(v.update_price_ms);
    byId('note').textContent = example === 'demo'
      ? 'The feed repeated the same price. One heartbeat and one removal came first.'
      : reasons[v.stop] + (v.update_price_ms === null
        ? ' No qualifying update was observed in this sample.'
        : ' The update may repeat a price or come from another game.');
    for (const [id, value] of [['c',v.connected_ms],['s',v.snapshot_price_ms],['u',v.update_price_ms]]) {
      byId(id).textContent = seconds(value);
      const bar = byId('m'+id);
      bar.max = Math.max(v.end_ms,1);
      bar.value = value ?? 0;
      bar.hidden = value === null;
      bar.setAttribute('aria-valuetext', seconds(value));
    }
    byId('detail').textContent = 'Elapsed from request start · ' + seconds(v.end_ms)
      + ' observed · ' + v.heartbeats + (v.heartbeats === 1 ? ' heartbeat' : ' heartbeats')
      + (v.partial_snapshot ? ' · Partial snapshot' : '');
    for (const id of ['demo','quiet']) byId(id).setAttribute('aria-pressed',String(example === id));
  }
  function reset(choice) {
    revision++;
    file.value = '';
    feedback.textContent = '';
    show(choice === 'demo' ? sample : still, choice);
  }
  for (const id of ['demo','quiet']) byId(id).addEventListener('click', () => reset(id));
  file.addEventListener('change', async () => {
    const run = ++revision;
    const selected = file.files[0];
    file.value = '';
    if (!selected) return;
    try {
      if (selected.size > 4096) throw Error();
      const v = JSON.parse(await selected.text());
      if (run !== revision) return;
      if (!valid(v)) throw Error();
      show(v,'');
      feedback.textContent = 'Loaded locally. First matching update · ' + seconds(v.update_price_ms) + '. ';
      const jump = document.createElement('a');
      jump.href = '#top';
      jump.textContent = 'View timings ↑';
      feedback.append(jump);
    } catch {
      if (run !== revision) return;
      show(sample,'demo');
      feedback.textContent = 'Could not read this report. Showing the fictional example. Choose the timing.json output only.';
    }
  });
  reset('demo');
  byId('examples').hidden = false;
  byId('reader').hidden = false;
})();
