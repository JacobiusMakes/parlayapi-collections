import {convert, readBoard} from './market.mjs';

const el=id=>document.getElementById(id);
const inputs=['home','draw','away'].map(el);
const output=['d1','dx','d2'].map(el);
const numberES=new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2});
const format=n=>numberES.format(Math.abs(n)<.005 ? 0 : n);
const clock=iso=>new Date(iso).toISOString().slice(0,19).replace('T',' ')+' UTC';
const subject=el('subject');
const defaults=subject.textContent;
let fromSample=false;
const read=el('read'), note=el('status'), games=el('games');
const amount=/^[+-]?[1-9][0-9]{2,4}$/;
function paint(){
 const values=inputs.map(n=>{
  const text=n.value.trim().replace(/^−/,'-');
  const ok=amount.test(text)&&Math.abs(Number(text))<=10000;
  n.setAttribute('aria-invalid',String(!ok));
  return ok? Number(text):NaN;
 });
 if(!values.every(Number.isFinite)){
  for(const n of [...output,el('margin')]) n.textContent='—';
  el('info').textContent='Falta una cuota válida. Comprueba los tres resultados.';
  return;
 }
 const {decimal,margin}=convert(values);
 output.forEach((n,i)=>n.textContent=format(decimal[i]));
 el('margin').textContent=format(margin)+' %';
 el('info').textContent='Suma de probabilidades implícitas del '+format(100+margin)+' %.';
}
function reset(){
 fromSample=false;
 for(const n of inputs)n.value=n.defaultValue;
 subject.textContent=defaults;
 paint();
}
for(const n of inputs){
 n.addEventListener('input',()=>{fromSample=false;subject.textContent='Cálculo manual · Cuotas editadas';paint()});
 n.setAttribute('aria-describedby','help');
}
el('reset').addEventListener('click',reset);
function node(tag,text){
 const item=document.createElement(tag);
 if(text!==undefined)item.textContent=text;
 return item;
}
function panel(g){
 const box=node('article');
 const fixture=g.home+' – '+g.away;
 box.append(node('h3',fixture),node('p','Inicio previsto · '+clock(g.start)));
 if(!g.rows.length) box.append(node('p','Sin filas 1X2 que cumplan el filtro.'));
 for(const row of g.rows){
  const line=node('div');line.className='quote';
  const src=node('span');src.append(node('b',row.book),node('small',clock(row.updated)));
  const prices=node('span');prices.append(node('b',row.decimal.map(format).join(' / ')),node('small','Margen '+format(row.margin)+' %'));
  const use=node('button','Usar fila');
  use.type='button';
  use.setAttribute('aria-label','Usar fila de '+row.book+' en '+fixture);
  use.addEventListener('click',()=>{
   inputs.forEach((n,i)=>{const v=row.prices[i];n.value=(v>0?'+':'')+v});
   fromSample=true;
   subject.textContent=fixture+' · '+row.book+' · '+clock(row.updated);
   paint();
   el('calculadora').scrollIntoView({block:'start'});
   inputs[0].focus({preventScroll:true});
  });
  line.append(src,prices,use);
  box.append(line);
 }
 box.append(node('p','Filas de la muestra omitidas por el filtro · '+g.omitted));
 return box;
}
read.addEventListener('click',async()=>{
 if(read.disabled)return;
 read.disabled=true;
 games.replaceChildren();
 if(fromSample)reset();
 note.textContent='Consultando la muestra…';
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),10000);
 try{
  const response=await fetch('https://parlay-api.com/v1/try/soccer_epl/odds',{
   credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,
   headers:{Accept:'application/json'}
  });
  if(response.status===429){
   note.textContent='Has alcanzado el límite de consultas. Espera antes de volver a intentarlo.';
   return;
  }
  if(response.status!==200)throw Error();
  const data=await response.json();
  const now=Date.now();
  const list=readBoard(data,now);
  const stamp='Consulta del '+clock(now)+'. ';
  if(!data.events_returned){note.textContent=stamp+'La API devolvió 0 partidos en esta muestra.';return}
  if(!list.length){note.textContent=stamp+'Ningún partido de la muestra pasó los filtros.';return}
  const cards=list.map(panel);
  games.replaceChildren(...cards);
  note.textContent=stamp+'Se muestran '+list.length+' de '+data.events_returned+' partidos. Cuotas decimales en orden 1 / X / 2.';
 }catch{
  note.textContent='No se pudo validar la muestra. Se desconoce el número de partidos.';
 }finally{
  clearTimeout(timer);
  read.disabled=false;
 }
});
reset();
for(const n of [...inputs,el('reset'),read])n.disabled=false;
