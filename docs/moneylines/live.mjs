import {selection} from '../two-books/check.mjs?v=match6';
import {results,heading,price} from './board.mjs';
const el=id=>document.getElementById(id);
const league=document.body.dataset.league;
const {endpoint}=selection(league);
const button=el('refresh');
const area=el('current');
function add(parent,tag,text){
  const child=document.createElement(tag);
  child.textContent=text;
  parent.append(child);
  return child;
}
function show(rows){
  const fragment=document.createDocumentFragment();
  for(const {away,home,times,pair} of rows){
    const block=add(fragment,'article','');
    add(block,'h3',away+' at '+home);
    if(!pair){
      add(block,'p','No comparison. Check both team prices, market type and update times in the response.');
      continue;
    }
    for (const {team,prices} of pair){
      const row=add(block,'p',team+'  ·  DraftKings '+price(prices[0])+'  /  FanDuel '+price(prices[1])+'  ');
      const a=add(row,'a','Compare returns');
      a.href='../payout-card/#'+[league,10000,...prices].join('/');
      a.setAttribute('aria-label','Compare returns for '+team);
    }
    add(block,'small','Market times in UTC, DraftKings then FanDuel. '+times.join('  /  '));
  }
  area.replaceChildren(fragment);
  const status=el('response');
  status.textContent=heading(rows)+' ';
  if(rows.length) add(status,'a','View results ↓').href='#current';
}
async function load(){
  if(button.disabled) return;
  button.disabled=true;
  area.replaceChildren();
  el('response').textContent='Checking the public sample…';
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),12000);
  try{
    const res=await fetch(endpoint,{credentials:'omit',cache:'no-store',signal:controller.signal,redirect:'error'});
    if(!res.ok){
      el('response').textContent=res.status===429?'Request limit reached. Try again later.':'Request failed with HTTP '+res.status+'. The game count is unknown.';
      return;
    }
    show(results(await res.json(),league));
  } catch{
    el('response').textContent='Could not read a valid sample. The game count is unknown.';
  } finally{
    clearTimeout(timer);button.disabled=false;
  }
}
button.addEventListener('click',load);
button.hidden=false;
