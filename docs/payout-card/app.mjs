import {compare,parsePrice,parseStake,fromHash,fragment,sports} from './math.mjs';

const el=id=>document.getElementById(id);
const canvas=el('poster');
const ctx=canvas.getContext('2d');
const usd=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const dollars=n=>usd.format(n/100);
const price=p=>p<0?'−'+Math.abs(p):'+'+p;
const controls=['stake','a','b'].map(el);
let sport='nba', version=0, link='';
const signup=new URL(el('key').href);
function draw({stake,prices,returns,gap}) {
  const g=ctx.createLinearGradient(0,0,1000,1350);
  g.addColorStop(0,'#202155');g.addColorStop(0.5,'#101230');g.addColorStop(1,'#090b19');
  ctx.fillStyle=g;ctx.fillRect(0,0,1080,1350);
  const glow=ctx.createRadialGradient(918,280,10,918,280,650);
  glow.addColorStop(0,'#9e66ff');glow.addColorStop(.35,'#5237e0');glow.addColorStop(1,'#32118100');
  ctx.fillStyle=glow;ctx.fillRect(0,0,1080,944);
  ctx.save();
  ctx.translate(1100,500);ctx.rotate(-.5);
  for(let i=0;i<16;i++){
    ctx.strokeStyle=i===5?'#aff6ff':'rgba(185,223,255,.37)';
    ctx.lineWidth=i===5?6:3;
    ctx.beginPath();ctx.ellipse(0,0,540+17*i,124+14*i,0,0,Math.PI*2);ctx.stroke();
  }
  ctx.restore();
  const lime='#d6ff53',light='#f9fcff',dim='#c2c7e8';
  function text(str,x,y,size,color=light,width=944,align='left',weight=800){
    ctx.font=weight+' '+size+'px Arial, sans-serif';
    ctx.textAlign=align;ctx.fillStyle=color;
    ctx.fillText(str,x,y,width);
  }
  text('ParlayAPI',64,96,48);
  text('MONEYLINE   /   EXAMPLE',1016,92,30,light,540,'right');
  text('SAME PICK   /   '+dollars(stake)+' STAKE',64,258,44);
  text(dollars(gap),54,460,213,lime);
  text(gap?'difference in total return':'both return the same amount',66,542,54);
  for(let i=0;i<2;i++){
    const y=701+172*i;
    ctx.fillStyle='#f3f6ff';ctx.fillRect(64,y,952,160);
    ctx.fillStyle=i?'#9947ee':'#3f63ff';ctx.fillRect(64,y,12,160);
    text(i?'B':'A',105,y+101,56,'#55587a',76);
    text(price(prices[i]),202,y+104,70,'#101136',270);
    text(dollars(returns[i]),978,y+103,69,'#101136',490,'right');
  }
  text('PRICE',69,677,31,dim);
  text('BACK IF YOU WIN',1012,677,31,dim,506,'right');
  text('Includes your original stake.',66,1094,40);
  text('Illustration only. Prices can change.',66,1154,35,dim,930,'left',500);
  ctx.fillStyle='#595888';ctx.fillRect(66,1220,946,2);
  text('COMPARE TWO PRICES',66,1293,32,lime,455);
  text('parlay-api.com/try',1010,1293,40,light,472,'right');
}
function render(invalidLink=false) {
  version++;
  link='';
  el('manual').hidden=true;el('feedback').textContent='';el('address').value='';
  const values=[parseStake(controls[0].value),parsePrice(controls[1].value),parsePrice(controls[2].value)];
  controls.forEach((ctrl,i)=>ctrl.setAttribute('aria-invalid',String(values[i]===null)));
  const card=compare(...values);
  el('actions').hidden=canvas.hidden=!card;
  el('notice').className=card&&!invalidLink?'':'bad';
  if(!card) {
    ctx.clearRect(0,0,1080,1350);
    canvas.setAttribute('aria-label','No valid comparison');
    el('result').textContent='';
    el('notice').textContent=values[0]===null?'Enter $0.01 to $10,000 with up to two decimals.':'Use American odds from −5000 to −100 or +100 to +5000. Include the minus sign for a negative price.';
    return;
  }
  el('notice').textContent=invalidLink?'Invalid shared link. Showing the default example.':'Illustration only. Both totals include your stake.';
  const message='A returns '+dollars(card.returns[0])+'. B returns '+dollars(card.returns[1])+'. '+(card.gap?'Difference of '+dollars(card.gap)+'.':'Equal returns.');
  el('result').textContent=message;
  canvas.setAttribute('aria-label','Example for '+dollars(card.stake)+' at '+card.prices.map(price).join(' and ')+'. '+message);
  draw(card);
  link=new URL('./',location.href).href+fragment(sport,card);
}
function load(){
  const c=fromHash(location.hash);
  sport=c?.sport || 'nba';
  el('sport').textContent=sport.toUpperCase();
  for(const id of ['back','sample']) el(id).href='../two-books/?league='+sport;
  signup.searchParams.set('next','/playground?sport='+sports[sport]+'&markets=h2h#project');
  signup.searchParams.set('utm_content',c?'linked_'+sport:'calculator');
  el('key').href=signup.href;
  controls[0].value=c?(c.stake/100).toFixed(2):'100';
  controls[1].value=c?price(c.prices[0]).replace('−','-'):'-110';
  controls[2].value=c?price(c.prices[1]).replace('−','-'):'+105';
  render(Boolean(location.hash&&!c));
}
function change(){
  render();
  const dst=new URL(location.href);
  dst.hash=link ? new URL(link).hash : '';
  history.replaceState(null,'',dst);
}
el('fields').addEventListener('input',change);
for(const b of document.querySelectorAll('[data-pair]')) b.onclick=()=>{
  const [a,d]=b.dataset.pair.split(',').map(Number);
  el('a').value=a>0?'+'+a:a;el('b').value=d>0?'+'+d:d;
  change();
};
el('save').onclick=()=>{
  if(!link) return;
  const a=document.createElement('a');
  a.download='parlayapi-moneyline-example.png';
  a.href=canvas.toDataURL('image/png');a.click();
};
el('share').onclick=async()=>{
  if(!link) return;
  const n=++version;
  el('manual').hidden=true;el('feedback').textContent='';
  try{
    await navigator.clipboard.writeText(link);
    if(n===version) el('feedback').textContent='Link copied. Anyone with it can see these numbers.';
  } catch {
    if(n!==version) return;
    el('manual').hidden=false;
    el('address').value=link;el('address').select();
  }
};
window.addEventListener('hashchange',load);
load();
el('fields').disabled=false;
