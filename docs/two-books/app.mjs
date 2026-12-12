import {inspect, example, endpoint} from './check.mjs';

const el=id=>document.getElementById(id);
const campaigns=new Map([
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
const link=el('share');
if(navigator.clipboard?.writeText) {
  link.textContent='Copy link for a teammate';
  link.addEventListener('click',async e=>{
    e.preventDefault();
    try {
      await navigator.clipboard.writeText(link.href);
      el('copied').textContent='Test link copied. No games or prices included.';
    } catch {
      el('copied').textContent='Copy this address manually: '+link.href;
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
  const {rows,complete}=inspect(board);
  const list=document.createDocumentFragment();
  for(const row of rows){
    const item=add(list,'article','');
    if(row.complete) item.className='ok';
    add(item,'h3',row.away+' at '+row.home);
    const split=add(item,'div','');
    split.className='split';
    row.quotes.forEach((q,i)=>{
      const box=add(split,'div',i?'FanDuel':'DraftKings');
      add(box,'strong',q.state==='Pair'?price(q.away)+' / '+price(q.home):q.state);
      if(q.updated) add(box,'small',q.updated.replace('T',' ').replace('.000Z','Z').replace('Z',' UTC'));
    });
  }
  el('games').replaceChildren(list);
  el('mode').textContent=time?'Public NBA sample':'Fictional example';
  el('summary').textContent=rows.length
    ? 'Both prices and clocks at both books in '+complete+' of '+rows.length+(rows.length===1?' game.':' games.')
    : 'The sample returned zero games. No comparison possible.';
  el('receipt').textContent=(time?'Read at '+time+' · ':'')+(rows.length?'Away / home · American odds · Market update times':'');
  el('reset').hidden=!time;
  el('jump').hidden=!time;
  el('output').hidden=false;
}

let active;
el('reset').onclick=()=>{
  active?.abort();
  active=null;
  render(example);
  el('check').disabled=false;
};
el('check').onclick=async()=>{
  const request=new AbortController();
  active=request;
  el('check').disabled=true;
  el('reset').hidden=false;
  el('jump').hidden=true;
  el('mode').textContent='NBA sample';
  el('summary').textContent='Checking both books…';
  el('receipt').textContent='';
  el('games').replaceChildren();
  const timer=setTimeout(()=>request.abort(),15000);
  try {
    const res=await fetch(endpoint,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:request.signal});
    if(!res.ok) throw Error('HTTP '+res.status);
    const board=await res.json();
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
render(example);
el('check').disabled=false;
