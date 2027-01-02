import {rivals, initialRival, inspect, linkedGame, example, selection, initialLeague, comparePair, compareClocks, payouts} from './check.mjs?v=pair9';
import {capture, movement, pickComparison, schedules, windowBudget, budgetLink} from './recheck.mjs?v=5';

const el=id=>document.getElementById(id);
const campaigns=new Map([
  ['reddit',['reddit','organic_social','odds_watch','nba_check']],
  ['instagram',['instagram','organic_social','odds_watch','nba_check']],
  ['threads',['threads','organic_social','odds_watch','nba_check']],
  ['x',['x','organic_social','odds_watch','nba_check']],
  ['betsmart',['betsmart','directory','two_book_betsmart','nba_check']],
  ['toolsforbettors',['toolsforbettors','directory','two_book_tfb','nba_check']],
  ['r',['r_tutorial','referral','two_book_r','point_in_time']],
  ['sql',['partner','email','two_book_sql','importer']],
  ['node',['partner','email','two_book_node','connector']],
  ['share',['teammate','referral','two_book_share','test_link']],
  ['directory',['github','directory','two_book_sample','directory']],
  ['js_slate',['github','sdk_example','js_nba_slate','board']],
  ['postgres',['github','api_client','two_book_sample','postgres']],
]);
const via=new URLSearchParams(location.search).getAll('via');
if(via.length===1 && campaigns.has(via[0])) {
  const params=campaigns.get(via[0]);
  const signup=new URL(el('signup').href);
  ['source','medium','campaign','content'].forEach((key,i)=>signup.searchParams.set('utm_'+key,params[i]));
  el('signup').href=signup;
}
const signupBase=new URL(el('signup').href);
const content=signupBase.searchParams.get('utm_content');
let current=initialLeague(location.search);
let rival=initialRival(location.search);
const menu=el('rival');
if(!rival) menu.add(new Option('Choose a book','',true,true));
for(const [key,label] of Object.entries(rivals)) menu.add(new Option(label,key));
menu.value=rival ?? '';
let target=linkedGame(location.search,location.hash);
const intro=el('intro').textContent;
let fromGame=location.hash.startsWith('#game=');
let pairedURL;
function updateLinks() {
  const signup=new URL(signupBase);
  const suffix=content==='nba_check' ? current.code+'_check'
    : current.code==='nba' ? content : content+'_'+current.code;
  signup.searchParams.set('next',current.next);
  signup.searchParams.set('utm_content',suffix);
  el('signup').href=signup.href;
  // Use a fixed entry label. Never copy the page query, book or game fragment.
  const budget=el('budget');
  const source=signup.searchParams.get('utm_source');
  const social=signup.searchParams.get('utm_campaign')==='odds_watch' &&
    ['reddit','instagram','threads','x'].includes(source);
  const medium=signup.searchParams.get('utm_medium');
  let entry=social ? source+'_board' : '';
  if(source==='github' && signup.searchParams.get('utm_campaign')==='two_book_sample') {
    if(medium==='directory') entry='directory_board';
    if(medium==='api_client') entry='two_books';
  }
  if(source==='github' && medium==='sdk_example' && signup.searchParams.get('utm_campaign')==='js_nba_slate') entry='js_slate_board';
  if(source==='r_tutorial' && medium==='referral' && signup.searchParams.get('utm_campaign')==='two_book_r') entry='r_board';
  if(budget) budget.href='../odds-api-cost/?league='+current.code+(entry ? '&via='+entry : '');
  pairedURL=new URL(signup);
  const replay=el('r-schedule');
  if(replay) replay.hidden=entry!=='r_board' || current.code!=='nba';
  pairedURL.searchParams.set('utm_content','pair_'+suffix);
  el('raw').href=current.endpoint;
  el('raw').textContent='Open the '+current.label+' JSON';
  el('local-check').hidden=!rival;
  el('cli-sport').textContent=current.key;
  el('cli-book').textContent=rival ?? '';
  el('intro').textContent=!rival ? 'Unknown or repeated book in this link. Choose one to compare with DraftKings.' : target
    ? 'See what a winning $100 would return at DraftKings and '+rivals[rival]+'. We’ll look for your game among up to five '+current.label+' matchups. Prices can change.'
    : intro.replace('FanDuel',rivals[rival]);
  el('check').textContent=target ? 'Check for this '+current.label+' game →' : 'Check the '+current.label+' sample →';
  document.querySelectorAll('[data-league]').forEach(n=>n.textContent=current.label);
  const share=new URL('./?via=share',location.href);
  if(current.code!=='nba') share.searchParams.set('league',current.code);
  if(rival && rival!=='fanduel') share.searchParams.set('vs',rival);
  el('share').href=share.href;
  el('share').hidden=!rival;
  el('copied').textContent='Only the league and books are shared. Each reader runs a fresh request.';
}

let savedSample=null;
let previous=null;
function clearSample() {
  savedSample=null;
  el('save').hidden=true;
  el('again').hidden=true;
  el('games').replaceChildren();
}
el('save').onclick=()=>{
  if(!savedSample) return;
  const file=new Blob([JSON.stringify(savedSample,null,2)],{type:'application/json'});
  const url=URL.createObjectURL(file);
  const download=document.createElement('a');
  download.href=url;
  download.download='board.json';
  download.click();
  setTimeout(()=>URL.revokeObjectURL(url),10000);
};

const link=el('share');
if(navigator.clipboard?.writeText) {
  link.textContent='Copy link for a teammate';
  link.addEventListener('click',async e=>{
    e.preventDefault();
    const target=link.href;
    try {
      await navigator.clipboard.writeText(target);
      if(link.href!==target) return;
      el('copied').textContent='Test link copied. No games or prices included.';
    } catch {
      if(link.href===target) el('copied').textContent='Copy this address manually at '+target;
    }
  });
}
const price=p=>(p>0?'+':'')+p;
function add(parent,tag,content) {
  const a=document.createElement(tag);
  a.textContent=content;
  parent.append(a);
  return a;
}
const dollars=cents=>'$'+(cents/100).toFixed(cents%100 ? 2 : 0);
const localTime=new Intl.DateTimeFormat('en-US',{
  month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',second:'2-digit',timeZoneName:'short'
});
function showTimes(item,row,received) {
  const stamps=row.quotes.map(q=>new Date(q.updated));
  const times=add(item,'div','');
  times.className='stamps';
  const age=Date.parse(received)-Math.min(...stamps);
  if(age>900000) add(times,'b','Earlier prices · At least one was over 15 minutes old when checked.');
  if(stamps.some(t=>t>Date.parse(received))) add(times,'b','A reported time is ahead of your device clock.');
  stamps.forEach((t,i)=>{
    const line=add(times,'div',i?rivals[row.rival]+' ':'DraftKings ');
    const stamp=add(line,'time',localTime.format(t));
    stamp.dateTime=t.toISOString();
  });
}
function showTotals(item, sides, row) {
  const grid=add(item,'div','');
  grid.className='lineup';
  for(const side of sides){
    const panel=add(grid,'div','');
    panel.className='payout';
    const header=add(panel,'h4',side.team+' win');
    header.append(' ');
    add(header,'span',side.difference ? dollars(side.difference)+' apart' : 'Same total');
    side.cents.forEach((amount,i)=>{
      const line=add(panel,'div','');
      add(line,'span',i?rivals[row.rival]:'DraftKings');
      add(line,'span',price(side.prices[i]));
      add(line,'strong',dollars(amount));
    });
    const link=add(panel,'a','Change stake or save a card ↗');
    link.href='../payout-card/#'+[current.code,10000,...side.prices].join('/');
    link.setAttribute('aria-label','Compare payouts for '+side.team+' at these prices');

  }
}

function showMovement(item,compared) {
  const box=add(item,'div','');
  box.className='recheck';
  add(box,'b',compared.changes.length ? 'What changed since your last check' : 'Same four prices at both checks');
  const description=add(box,'div','');
  description.className='check-time';
  description.textContent='Previous check · '+localTime.format(new Date(compared.before));
  for (const change of compared.changes) {
    const line=add(box,'div','');
    line.className='quote-change';
    const book=change.book==='draftkings' ? 'DraftKings' : rivals[change.book];
    add(line,'span',change.team+' · '+book);
    add(line,'strong',price(change.from)+' → '+price(change.to));
  }
  if(compared.evenMoney) {
    const note=add(box,'small','−100 and +100 both pay even money. The sign alone doesn’t count as a move. ');
    add(note,'a','See the $100 example').href='#even-money';
  }
  add(box,'small','Prices could have moved between checks.');
}

function showBudget(list, games, {minutes,hours}) {
  const card=add(list,'aside','');
  card.className='handoff schedule';
  add(card,'h3','Budget for a similar '+current.label+' slate');
  const n=value=>value.toLocaleString('en-US');
  const shared=games*60-minutes;
  add(card,'p','Check once a minute for an hour before each start. One '+current.label+
    ' request can cover overlapping games.'+(shared ? ' That takes '+minutes+' calls instead of '+games*60+'.' : ' That takes '+minutes+' calls.'));
  const choices=add(card,'div','');
  choices.className='choices';
  const estimates=[['20 similar game days',minutes*20]];
  if(minutes!==hours*60) estimates.push(['Calculator · '+hours+' h/day × 20',hours*60*20]);
  for (const [label,amount] of estimates) {
    const option=add(choices,'div','');
    add(option,'strong',n(amount)+' credits');
    add(option,'p',label);
  }
  add(card,'p','One US moneyline request per check. The calculator rounds up to whole hours. Try a slower interval to compare plans.');
  const link=add(card,'a','Compare '+current.label+' plans ↗');
  link.className='jump';
  link.id='window-cost';
  link.href=budgetLink(current,hours,signupBase).href;
}

function render(board, time) {
  const {rows,complete}=inspect(board,time ? current.key : example.sport_key,time ? rival : 'fanduel');
  const reading=time ? capture(board,current.key,rival,time) : null;
  const list=document.createDocumentFragment();
  // Keep every incomplete game visible. The download preserves response order.
  const totals=new Map(rows.map(row=>[row,payouts(row)]));
  const rank=row=>totals.get(row) ? 2 : Number(row.complete);
  const ordered=time && complete ? [...rows].sort((a,b)=>rank(b)-rank(a)) : [...rows];
  const match=time && target ? rows.find(row=>row.id===target) : null;
  if(match && ordered[0]!==match) {
    const at=ordered.indexOf(match);
    ordered.splice(at,1);
    ordered.unshift(match);
  }
  const changes=new Map(ordered.map(row=>[row,movement(previous,reading,row.id)]));
  const budget=time && windowBudget(board.events,time);
  if(budget) showBudget(list,rows.length,budget);
  const firstPair=budget ? null : pickComparison(ordered,totals,changes);
  const count=rows.filter(row=>totals.get(row)).length;
  for(const row of ordered){
    const item=add(list,'article','');
    if(row.complete) item.className='ok';
    if(time && target && row===ordered[match ? 1 : 0]) add(item,'p','Other games in this sample').className='label';
    add(item,'h3',row.away+' at '+row.home);
    const pair=comparePair(row);
    const sides=totals.get(row);
    if(time && pair) showTimes(item,row,time);
    const change=changes.get(row);
    if(change) showMovement(item,change);
    else if(previous && time && previous.games[row.id]) {
      add(item,'small','Cannot compare these checks. Confirm the game, start time, both prices and market timestamps.');
    }
    if(sides) showTotals(item,sides,row);
    else if(pair) add(item,'p',pair.clockGapMs>120000 ? 'Updates are over two minutes apart. No payout comparison.' : 'A price is outside the range for this $100 example.');
    const info=pair ? add(item,'details','') : item;
    if(pair) add(info,'summary','Update times and win estimates');
    const split=add(info,'div','');
    split.className='split';
    row.quotes.forEach((q,i)=>{
      const box=add(split,'div',i?rivals[row.rival]:'DraftKings');
      add(box,'strong',q.state==='Pair'?price(q.away)+' / '+price(q.home):q.state);
      if(q.updated) {
        const stamp=add(box,'small','');
        const [day,utc]=q.updated.split('T');
        add(stamp,'span',day+' ');
        add(stamp,'span',utc.replace('.000Z','Z').replace('Z',' UTC'));
      }
      if(pair) {
        const estimate = add(box,'div','Home win, after removing the margin');
        estimate.className='estimate';
        add(estimate,'b',(100 * pair.homeShares[i]).toFixed(2)+'%');
      }
    });
    if(pair) {
      const delta=add(info,'div','');
      delta.className='delta';
      const points=pair.gapPoints > 0 && pair.gapPoints < 0.01 ? '<0.01' : pair.gapPoints.toFixed(2);
      add(delta,'span',points+' percentage points apart');
      add(delta,'span',compareClocks(row));
      add(delta,'a','How it works').href='#no-vig';
    }
    if(time && row===firstPair) {
      const prompt=el('schedule').content.cloneNode(true);
      prompt.querySelectorAll('[data-league]').forEach(n=>n.textContent=current.label);
      const links=schedules(pairedURL,current,Boolean(change));
      prompt.querySelector('#paired-signup').href=links.free;
      prompt.querySelector('#monthly').href=links.paid;
      const costs=prompt.querySelector('#paired-cost');
      if(costs && el('budget')) costs.href=el('budget').href;
      list.append(prompt);
    }
  }
  el('games').replaceChildren(list);
  el('mode').textContent=time?current.label+' sample':'Fictional example · No live prices';
  el('summary').textContent=rows.length
    ? 'Payouts for '+count+' of '+rows.length+(rows.length===1?' game.':' games.')
    : 'The sample returned zero games. No comparison possible.';
  el('receipt').textContent=(time && rows.length?'Checked '+localTime.format(new Date(time))+' · ':'')+(rows.length?'Winning totals include your $100. Prices may have changed. Check overtime and tie rules.':'');
  if(time && target) {
    el('summary').textContent=match
      ? (totals.get(match) ? 'Found your game.' : 'Found your game. No comparable payouts.')
      : 'No match for your game in this sample.';
    if(!rows.length) el('receipt').textContent='The check returned zero games.';
  }
  if(budget) {
    el('receipt').textContent='Every scheduled start in this sample has passed. These are snapshots. Game status and current availability are unknown. '+el('receipt').textContent;
  }
  el('reset').hidden=!time;

  if(time && !budget && rows.length && !count) el('receipt').textContent+=' · Try another league or check your game in the request builder below.';
  el('again').hidden=!reading || !(target ? reading.games[target] : Object.keys(reading.games).length);
  previous=reading;
  savedSample=time ? board : null;
  el('save').hidden=!savedSample;
  el('output').hidden=false;
  if(time && target) {
    // Leave the page alone if a reader scrolled away while the request was running.
    const button=el('check').getBoundingClientRect();
    if(button.bottom>0 && button.top<window.innerHeight)
      el('output').scrollIntoView({block:'start',behavior:'instant'});
  }
}

let active;
function reset(showExample=false){
  previous=null;
  active?.abort();
  active=null;
  if(!rival || ((fromGame || rival!=='fanduel') && !showExample)) {
    clearSample();
    el('output').hidden=true;
  } else render(example);
  el('check').disabled=!rival;
}
el('reset').onclick=()=>reset(true);
window.addEventListener('hashchange',()=>{
  if(location.hash==='#no-vig' || location.hash==='#even-money') return;
  fromGame ||= location.hash.startsWith('#game=');
  const next=linkedGame(location.search,location.hash);
  if(target!==next) {
    target=next;
    updateLinks();
    reset();
  }
});
const choices=el('leagues').querySelectorAll('input');
choices.forEach(input=>{
  input.checked=input.value===current.code;
  input.onchange=()=>{
    if(!input.checked) return;
    current=selection(input.value);
    target=null;
    updateLinks();
    reset();
    const url=new URL(location.href);
    url.searchParams.set('league',current.code);
    if(url.hash.startsWith('#game=')) url.hash='';
    history.replaceState(null,'',url);
  };
});
menu.onchange=()=>{
  rival=Object.hasOwn(rivals,menu.value) ? menu.value : null;
  const url=new URL(location.href);
  if(rival) {
    url.searchParams.set('vs',rival);
    history.replaceState(null,'',url);
    if(!menu.options[0].value) menu.remove(0);
  }
  updateLinks();
  reset();
};
el('again').onclick=()=>el('check').click();
el('check').onclick=async()=>{
  if(!rival) return;
  const request=new AbortController();
  active=request;
  el('check').disabled=true;
  el('output').hidden=false;
  el('reset').hidden=false;
  clearSample();
  el('mode').textContent=current.label+' sample';
  el('summary').textContent='Checking both books…';
  el('receipt').textContent='';
  const timer=setTimeout(()=>request.abort(),15000);
  try {
    const res=await fetch(current.endpoint,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:request.signal});
    if(res.status!==200) throw Error('HTTP '+res.status);
    const board=await res.json();
    if(board?.demo!==true || request.signal.aborted) throw Error('Unexpected sample');
    if(active===request) render(board,new Date().toISOString());
  } catch(err) {
    if(active!==request) return;
    previous=null;
    const code=/^HTTP \d+$/.test(err.message)?err.message:'Request or data error';
    el('summary').textContent=code+(target ? '. Could not check this game.' : '. Game count unknown.');
    el('receipt').textContent=code==='HTTP 429'?'Rate limited. Wait before trying again.':'Check the raw response. No automatic retry.';
  } finally {
    clearTimeout(timer);
    if(active===request) { active=null; el('check').disabled=false; }
  }
};
updateLinks();
reset();
el('leagues').hidden=false;
el('rival-label').hidden=false;
