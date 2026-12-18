import {shareInFlight} from './share-board.mjs';

// One independent simulation per selection. The transport is a local function.
export async function playRound(mode){
  if(!['together','late','limited'].includes(mode))throw new RangeError('Unknown timing');
  let requests=0;
  const limit=new Error('HTTP 429');
  const read=shareInFlight(async()=>{
    const sequence=++requests;
    if(mode==='limited')throw limit;
    return {sequence,market:{home:sequence===1?-105:-120}};
  });
  const receive=async()=>{
    try{return await read();}
    catch(error){if(error===limit)return 429;throw error;}
  };
  const early=mode==='late'?2:3;
  const views=await Promise.all(Array.from({length:early},receive));
  if(mode==='late')views.push(await receive());
  return {requests,views};
}

export function nextStep(round,audit){
  if(round.views.includes(429))return null;
  const refreshes=6*60*30;
  const original=refreshes*3;
  const usage=refreshes*round.requests;
  const tier=audit.fit(usage);
  const monthly=new URL(audit.destination(tier));
  monthly.searchParams.set('utm_content','share_monthly_'+tier.toLowerCase());
  const test=new URL(audit.destination('Free'));
  test.searchParams.set('utm_content','share_signup');
  test.searchParams.set('next','/playground?sport=basketball_nba&markets=h2h&interval=1&hours=6&days=30&live=0#project');
  return {original,usage,tier,monthly:monthly.href,test:test.href};
}

async function mount(audit){
  const el=id=>document.getElementById(id);
  const buttons=Array.from(el('round-options').querySelectorAll('button'));
  const format=n=>n.toLocaleString('en-US');
  let latest=0;
  async function show(mode){
    const id=++latest;
    el('board-plan').hidden=true;
    el('board-monthly').removeAttribute('href');
    el('board-test').removeAttribute('href');
    el('board-lanes').replaceChildren();
    el('board-result').textContent='';
    buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    try{
      const round=await playRound(mode);
      if(id!==latest)return;
      const plan=nextStep(round,audit);
      const readers=['Scoreboard','Alert','Model'];
      round.views.forEach((v,i)=>{
        const tile=document.createElement('div');
        const name=document.createElement('span');
        name.textContent=readers[i];
        const number=document.createElement('b');
        number.textContent=v===429?'429':String(v.market.home).replace('-','−');
        const caption=document.createElement('small');
        caption.textContent=v===429?'No quote':'Read '+v.sequence;
        if(v.sequence===2)tile.className='later';
        tile.append(name,number,caption);
        el('board-lanes').append(tile);
      });
      el('board-result').textContent={
        together:'One request. All three views asked before it finished. Each got its own copy of the same home moneyline.',
        late:'Two requests. The scoreboard and alert shared one read. The model asked after it finished and got a new price.',
        limited:'One request. All three views saw HTTP 429. No retry ran. Wait for the limit to reset and check Retry-After when provided.'
      }[mode];
      if(plan){
        el('board-volume').textContent=format(plan.original)+' → '+format(plan.usage)+' credits';
        el('board-why').textContent='At '+round.requests+(round.requests===1?' call':' calls')+' per refresh, '+plan.tier+' fits this example by volume. A free account can test a smaller sample.';
        el('board-monthly').href=plan.monthly;
        el('board-monthly').textContent='Choose '+plan.tier+' monthly';
        el('board-test').href=plan.test;
        el('board-plan').hidden=false;
      }
    }catch{
      if(id===latest)el('board-result').textContent='Replay unavailable. You can still download the example below.';
    }
  }
  buttons.forEach(b=>b.addEventListener('click',()=>show(b.dataset.mode)));
  el('board-lab').hidden=false;
  el('board-fallback').hidden=true;
  await show('together');
}
if(typeof document!=='undefined' && typeof requestAudit!=='undefined' && typeof structuredClone==='function')mount(requestAudit);
