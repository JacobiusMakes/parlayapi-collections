export const SPORT='soccer_brazil_campeonato';
const okDate = s => typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s)
  && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s+'T');
export function valid(a,b) {
  return okDate(a) && okDate(b) && '1900-01-01'<=a && a<=b && b<='2100-12-31';
}
const positive = n => Number.isSafeInteger(n) && n>0;
export function ranges(data) {
  const {filters_applied:f,summary:s,by_sport:sports,by_source:rows}=data;
  if(f?.sport_key!==SPORT || f.source!==null || f.min_rows!==null ||
      s?.sports_covered!==1 || !positive(s.total_rows) ||
      !Array.isArray(rows) || !rows.length || s.distinct_sources!==rows.length ||
      !Array.isArray(sports) || sports.length!==1 || sports[0].sport_key!==SPORT ||
      sports[0].rows!==s.total_rows || sports[0].sources!==rows.length) throw Error('scope');
  const seen=new Set();
  let total=0;
  const spans=rows.map(r=>{
    if(typeof r.source!=='string' || !r.source.trim() || seen.has(r.source.trim().toLowerCase()) ||
       !positive(r.rows) || r.sports!==1 || !valid(r.first_d,r.last_d)) throw Error('row');
    seen.add(r.source.trim().toLowerCase());
    total+=r.rows;
    return [r.first_d,r.last_d];
  });
  const first=spans.map(x=>x[0]).sort()[0], last=spans.map(x=>x[1]).sort().at(-1);
  if(total!==s.total_rows || first!==s.earliest_date || last!==s.latest_date ||
      first!==sports[0].first_d || last!==sports[0].last_d) throw Error('totals');
  return {total,spans};
}
export function partition(spans,a,b){
  if(!valid(a,b)) throw Error('interval');
  let full=0,part=0,out=0;
  for(const [start,end] of spans){
    if(start<=a && end>=b) full++;
    else if(start>b || end<a) out++;
    else part++;
  }
  return {full,part,out};
}
const format=s=>new Date(s).toLocaleDateString('pt-BR',{dateStyle:'long',timeZone:'UTC'});
// A date-only historical odds request is timed from midnight UTC.
// Only show a signup option for a single date inside a returned source span.
export function dayPlan(spans,a,b,now){
  if(!valid(a,b) || a!==b || !Number.isFinite(now))return null;
  const midnight=Date.parse(a+'T00:00:00Z');
  if(now<midnight || !spans.some(([lo,hi])=>lo<=a && a<=hi))return null;
  for(const [tier,hours] of [['Free',48],['Starter',168],['Pro',720],['Business',2160]]){
    const expires=midnight+hours*3600000;
    if(now<=expires)return {tier,hours,expires};
  }
  return null;
}
if(typeof document!=='undefined'){
  const el=id=>document.getElementById(id);
  const message=s=>{el('status').textContent=s};
  const choice=el('choice'),latest=el('latest');
  let expiry;
  function resetOffer(){
    clearTimeout(expiry);
    el('offer').hidden=true;
    choice.removeAttribute('href');
    choice.textContent='';
    el('window').textContent='';
  }
  const source=location.hash.slice(1);
  const entry=['readme','openapi','console'].includes(source)?source:'page';
  function advice(){
    resetOffer();
    if(!data || busy || el('report').hidden || !valid(start.value,end.value))return;
    const a=start.value,b=end.value,now=Date.now();
    const tell=t=>{el('window').textContent=t};
    if(a!==b)return tell('Para conferir o plano de um dia, use a mesma data nos dois campos.');
    if(a>new Date(now).toISOString().slice(0,10))return tell('Escolha uma data que já chegou em UTC.');
    const plan=dayPlan(data.spans,a,b,now);
    if(!plan)return tell(data.spans.some(([lo,hi])=>lo<=a && a<=hi)
       ? 'O dia fica além dos 90 dias do Business. Confira os planos de prazo maior e valide as odds antes de assinar.'
       : 'Nenhuma fonte abrange essa data. Confira outra data antes de usar créditos.');
    const {hours,expires,tier}=plan;
    const limit=new Date(expires).toLocaleDateString('pt-BR',{timeZone:'UTC'});
    tell(tier+' é o primeiro plano que alcança essa data ('+hours.toLocaleString('pt-BR')+' h). Prazo estimado até 00h UTC de '+limit+' pelo relógio do aparelho. Confirme se há preços para o jogo antes de assinar.');
    const link=new URL('https://parlay-api.com/signup');
    if(tier!=='Free'){
      link.searchParams.set('tier',tier.toLowerCase());
      link.searchParams.set('billing_interval','month');
    }
    link.searchParams.set('utm_source','github_pages');
    link.searchParams.set('utm_medium','api_client');
    link.searchParams.set('utm_campaign','br_day_'+entry);
    link.searchParams.set('utm_content',tier.toLowerCase());
    choice.href=link.href;
    choice.textContent=tier==='Free'?'Criar conta grátis ↗':'Ver cadastro do '+tier+' mensal ↗';
    el('offer').hidden=false;
    expiry=setTimeout(advice,Math.min(expires-now+1,2_000_000_000));
  }
  choice.addEventListener('click',e=>{
    const old=choice.href;
    advice();
    if(old!==choice.href)e.preventDefault();
  });
  latest.addEventListener('click',()=>{
    if(!data || busy)return;
    start.value=end.value=data.spans.map(x=>x[1]).sort().at(-1);
    render();
  });
  window.addEventListener('pageshow',()=>{if(data)render()});
  const hide=s=>{resetOffer();el('one-day').hidden=true;el('report').hidden=true;el('dates').textContent='';el('label').textContent=s};
  const start=el('start'),end=el('end'),button=el('load');
  let data=null,stamp='',busy=false;
  function render(){
    if(busy)return;
    if(!valid(start.value,end.value)){
      hide('Confira as datas');
      message('Escolha duas datas válidas entre 1900 e 2100, com o início até a data final.');
      return;
    }
    if(!data){hide('Período escolhido');message('Consulte o arquivo para comparar essas datas.');return}
    const {full,part,out}=partition(data.spans,start.value,end.value);
    el('label').textContent='Consulta de '+stamp;
    el('dates').textContent=start.value===end.value?format(start.value)+' (UTC)':format(start.value)+' a '+format(end.value);
    el('n').textContent=full;
    el('total').textContent=data.spans.length;
    [full,part,out].forEach((n,i)=>{
      el(['full','part','out'][i]).textContent=n;
      document.querySelectorAll('.bar span')[i].style.flexGrow=String(n);
    });
    el('foot').textContent=data.total.toLocaleString('pt-BR')+' registros no arquivo da liga, somando todas as datas.';
    el('report').hidden=false;
    el('one-day').hidden=false;
    advice();
    message('Fontes com limites compatíveis para o período escolhido: '+full+' de '+data.spans.length+'. Pode haver lacunas.');
  }
  for(const input of [start,end])input.addEventListener('input',render);
  button.addEventListener('click',async()=>{
    if(busy)return;
    if(!valid(start.value,end.value)){render();return}
    busy=true;button.disabled=true;data=null;
    hide('Consultando…');message('Buscando o resumo da liga…');
    const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),12000);
    try{
      const response=await fetch(el('raw').href,{credentials:'omit',referrerPolicy:'no-referrer',signal:abort.signal,redirect:'error',cache:'no-store'});
      if(response.status!==200)throw Error('status');
      data=ranges(await response.json());
      stamp=new Date().toLocaleString('pt-BR',{timeZone:'UTC',dateStyle:'short',timeStyle:'short'})+' UTC';
    }catch{
      data=null;hide('Sem resultado');message('Não foi possível validar o resumo. Tente mais tarde ou confira o JSON.');
    }finally{
      clearTimeout(timer);busy=false;button.disabled=false;
      button.textContent='Atualizar consulta';
      if(data)render();
    }
  });
  message('');el('live').hidden=false;
  if(start.value!==start.defaultValue || end.value!==end.defaultValue) render();
}
