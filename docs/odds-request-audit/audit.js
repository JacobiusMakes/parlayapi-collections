'use strict';
const requestAudit = (() => {
  const fields = ['calls','credits','duplicate_calls','duplicate_credits','shared_calls','shared_credits'];
  const tiers = [['Free',1000],['Starter',20000],['Pro',100000],['Business',1000000],['Enterprise',5000000],['Scale',50000000]];
  function parse(text) {
    if (typeof text !== 'string' || text.length > 512 || !/^\s*\{\s*"[a-z_]+"\s*:\s*(0|[1-9][0-9]*)(\s*,\s*"[a-z_]+"\s*:\s*(0|[1-9][0-9]*)){5}\s*\}\s*$/.test(text)) throw Error('format');
    const x = JSON.parse(text);
    if (Object.keys(x).length !== fields.length || fields.some(f => !Number.isSafeInteger(x[f]))) throw Error('fields');
    const {calls,credits,duplicate_calls:d,duplicate_credits:e,shared_calls:s,shared_credits:t} = x;
    if (calls > 100000 || s < 1 || calls !== s+d || credits !== t+e ||
        t < s || t > s*999999999 || e < d || e > d*999999999 ||
        e < d*Math.max(1,t-(s-1)*999999999) || e > d*(t-s+1) || (s===1 && e!==d*t)) throw Error('counts');
    return x;
  }
  function fit(credits) {
    if (!Number.isSafeInteger(credits) || credits<1) throw Error('credits');
    return tiers.find(([,cap]) => credits <= cap)?.[0] || null;
  }
  function destination(tier) {
    if (!tiers.some(([name]) => name === tier)) throw Error('tier');
    const p = new URLSearchParams();
    const paid = tier !== 'Free';
    if (paid) {p.set('tier',tier.toLowerCase());p.set('billing_interval','month');}
    p.set('utm_source','github_pages');p.set('utm_medium','developer_tool');
    p.set('utm_campaign','odds_request_audit');p.set('utm_content',paid?'monthly_'+tier.toLowerCase():'signup');
    return 'https://parlay-api.com/signup?'+p;
  }
  return {parse,fit,destination};
})();
if (typeof module !== 'undefined') module.exports = requestAudit;
if (typeof document !== 'undefined') {
  const $ = id => document.getElementById(id);
  const n = i => i.toLocaleString('en-US');
  const examples = {
    nba: {calls:64800,credits:194400,duplicate_calls:43200,duplicate_credits:129600,shared_calls:21600,shared_credits:64800},
    desk:{calls:86400,credits:259200,duplicate_calls:43200,duplicate_credits:129600,shared_calls:43200,shared_credits:129600},
    tiny:{calls:6,credits:16,duplicate_calls:2,duplicate_credits:6,shared_calls:4,shared_credits:10}
  };
  const copy = {
    nba:'Three processes each request NBA moneylines, spreads and totals at the same instant. Each checks once a minute, 12 hours a day for 30 days, in one region.',
    desk:'Two workers each request NBA and NHL odds separately every minute. Each league costs three credits per check for three markets in one region, 12 hours a day for 30 days.',
    tiny:'Three calls match. A fourth is one millisecond later, a fifth has different permissions and the last requests a different board. This is the Python demo.',
    own:'Only the six totals from your file are shown. Confirm that the source has one row per actual call and covers the right time period.'
  };
  let selected, rows, version = 0;
  const buttons = Array.from(document.querySelectorAll('[data-example]'));
  function clear() {
    ++version;
    rows = null;
    $('msg').textContent='';
    $('report').hidden=true;
    $('action').removeAttribute('href');
    $('whole').checked=$('approved').checked=false;
    buttons.forEach(b=>b.setAttribute('aria-pressed','false'));
    $('file').value='';
  }
  function paint() {
    if (!rows) return;
    const full = selected==='own' ? $('whole').checked : selected!=='tiny';
    const apply = $('approved').checked && rows.duplicate_calls>0;
    $('report').hidden=false;
    $('story').textContent=copy[selected];
    $('badge').textContent=selected==='own'?'Your file':selected==='tiny'?'Fictional excerpt':'Fictional month';
    $('gross').textContent=n(rows.credits);
    $('remaining').textContent=n(rows.shared_credits);
    $('before').textContent=n(rows.calls)+' calls';
    $('after').textContent=n(rows.shared_calls)+' calls';
    $('review').textContent=n(rows.duplicate_calls)+' calls worth '+n(rows.duplicate_credits)+' credits to review';
    $('kept').style.width=100*rows.shared_credits/rows.credits+'%';
    $('applyBox').hidden=!rows.duplicate_calls || !full;
    $('wholeBox').hidden=selected!=='own';
    $('action').removeAttribute('href');
    $('action').hidden=true;
    const tier=full?requestAudit.fit(apply?rows.shared_credits:rows.credits):null;
    $('tier').textContent=full ? (tier ? tier+' by credit volume' : 'Above the listed plans') : 'Partial period';
    $('why').textContent=full ? (apply?'Assumes every repeat can safely share a result. ':'Uses all calls as recorded. ')+(tier?'Check the data you need before buying.':'Discuss your volume with ParlayAPI.') : 'A partial log cannot establish a monthly plan.';
    if (tier) {
      $('action').href=requestAudit.destination(tier);
      $('action').textContent=tier==='Free'?'Start free':'Choose '+tier+' monthly';
      $('action').hidden=false;
    }
  }
  function show(key, x) {
    selected=key;
    rows=x;
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.example===key)));
    $('confirm').textContent=key==='own'?'I verified every match is safe to share.':'Model sharing all matching calls';
    paint();
  }
  buttons.forEach(b=>b.addEventListener('click',()=>{
    clear();show(b.dataset.example,examples[b.dataset.example]);
  }));
  $('whole').onchange=()=>{$('approved').checked=false;paint();};
  $('approved').onchange=paint;
  $('file').onchange=async()=>{
    const f=$('file').files[0];
    clear();
    const ticket=version;
    try {
      if (!f || f.size>512) throw Error('size');
      const text=await f.text();
      if (ticket!==version) return;
      show('own',requestAudit.parse(text));
      $('msg').textContent='Summary loaded locally.';
      $('msg').focus();
    } catch {
      if(ticket===version) {
        $('msg').textContent='No estimate. Choose only the six totals produced by the Python command below.';
        $('msg').focus();
      }
    }
  };
  $("file").disabled=false;
  clear();
  show('nba',examples.nba);
  $('controls').hidden=false;
  $('fallback').hidden=true;
}
