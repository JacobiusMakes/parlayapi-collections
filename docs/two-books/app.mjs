import {inspect, example, selection, initialLeague, comparePair, compareClocks} from './check.mjs?v=leagues4';

const el=id=>document.getElementById(id);
const campaigns=new Map([
  ['instagram',['instagram','organic_social','odds_watch','nba_check']],
  ['threads',['threads','organic_social','odds_watch','nba_check']],
  ['x',['x','organic_social','odds_watch','nba_check']],
  ['betsmart',['betsmart','directory','two_book_betsmart','nba_check']],
  ['toolsforbettors',['toolsforbettors','directory','two_book_tfb','nba_check']],
  ['r',['r_tutorial','referral','two_book_r','point_in_time']],
  ['sql',['partner','email','two_book_sql','importer']],
  ['node',['partner','email','two_book_node','connector']],
  ['share',['teammate','referral','two_book_share','test_link']],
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
let pairedURL;
function updateLinks() {
  const signup=new URL(signupBase);
  const suffix=content==='nba_check' ? current.code+'_check'
    : current.code==='nba' ? content : content+'_'+current.code;
  signup.searchParams.set('next',current.next);
  signup.searchParams.set('utm_content',suffix);
  el('signup').href=signup.href;
  pairedURL=new URL(signup);
  pairedURL.searchParams.set('utm_content','pair_'+suffix);
  el('raw').href=current.endpoint;
  el('raw').textContent='Open the '+current.label+' JSON';
  el('check').textContent='Check the '+current.label+' sample →';
  document.querySelectorAll('[data-league]').forEach(n=>n.textContent=current.label);
  const share=new URL('./?via=share',location.href);
  if(current.code!=='nba') share.searchParams.set('league',current.code);
  el('share').href=share.href;
  el('copied').textContent='Only the league and test link are shared. Each reader runs a fresh request.';
}

let savedSample=null;
function clearSample() {
  savedSample=null;
  el('save').hidden=true;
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
function render(board, time) {
  const {rows,complete}=inspect(board,time ? current.key : example.sport_key);
  const list=document.createDocumentFragment();
  // Keep every incomplete game visible. The download preserves response order.
  const ordered=time && complete ? [...rows].sort((a,b)=>Number(b.complete)-Number(a.complete)) : rows;
  for(const row of ordered){
    const item=add(list,'article','');
    if(row.complete) item.className='ok';
    add(item,'h3',row.away+' at '+row.home);
    const split=add(item,'div','');
    split.className='split';
    const pair = comparePair(row);
    row.quotes.forEach((q,i)=>{
      const box=add(split,'div',i?'FanDuel':'DraftKings');
      add(box,'strong',q.state==='Pair'?price(q.away)+' / '+price(q.home):q.state);
      if(q.updated) {
        const stamp=add(box,'small','');
        const [day,utc]=q.updated.split('T');
        add(stamp,'span',day+' ');
        add(stamp,'span',utc.replace('.000Z','Z').replace('Z',' UTC'));
      }
      if(pair) {
        const estimate = add(box,'div','Home · no-vig');
        estimate.className='estimate';
        add(estimate,'b',(100 * pair.homeShares[i]).toFixed(2)+'%');
      }
    });
    if(pair) {
      const delta=add(item,'div','');
      delta.className='delta';
      const points=pair.gapPoints > 0 && pair.gapPoints < 0.01 ? '<0.01' : pair.gapPoints.toFixed(2);
      add(delta,'span',points+' pp gap');
      add(delta,'span',compareClocks(row));
      add(delta,'a','How it works').href='#no-vig';
    }
    if(time && row===ordered[0] && row.complete) {
      const prompt=el('continue').content.cloneNode(true);
      prompt.querySelectorAll('[data-league]').forEach(n=>n.textContent=current.label);
      prompt.querySelector('a').href=pairedURL.href;
      list.append(prompt);
    }
  }
  el('games').replaceChildren(list);
  el('mode').textContent=time?'Public '+current.label+' sample':'Fictional example';
  el('summary').textContent=rows.length
    ? 'Both prices and clocks at both books in '+complete+' of '+rows.length+(rows.length===1?' game.':' games.')
    : 'The sample returned zero games. No comparison possible.';
  el('receipt').textContent=(time?'Read at '+time+' · ':'')+(rows.length?'Away / home · American odds · One market timestamp per book':'');
  el('reset').hidden=!time;
  if(time && complete) el('receipt').textContent+=' · Paired games first';
  if(time && !complete) el('receipt').textContent+=' · Try another league or check your game in the request builder below.';
  savedSample=time ? board : null;
  el('save').hidden=!savedSample;
  el('output').hidden=false;
}

let active;
function reset(){
  active?.abort();
  active=null;
  render(example);
  el('check').disabled=false;
}
el('reset').onclick=reset;
const choices=el('leagues').querySelectorAll('input');
choices.forEach(input=>{
  input.checked=input.value===current.code;
  input.onchange=()=>{
    if(!input.checked) return;
    current=selection(input.value);
    updateLinks();
    reset();
    const url=new URL(location.href);
    url.searchParams.set('league',current.code);
    history.replaceState(null,'',url);
  };
});
el('check').onclick=async()=>{
  const request=new AbortController();
  active=request;
  el('check').disabled=true;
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
    const code=/^HTTP \d+$/.test(err.message)?err.message:'Request or data error';
    el('summary').textContent=code+'. Game count unknown.';
    el('receipt').textContent=code==='HTTP 429'?'Rate limited. Wait before trying again.':'Check the raw response. No automatic retry.';
  } finally {
    clearTimeout(timer);
    if(active===request) { active=null; el('check').disabled=false; }
  }
};
updateLinks();
reset();
el('leagues').hidden=false;
