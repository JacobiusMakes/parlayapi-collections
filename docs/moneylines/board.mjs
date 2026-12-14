import {inspect,selection,payouts} from '../two-books/check.mjs?v=match6';

export function results(board,league) {
  const {key}=selection(league);
  const {rows}=inspect(board,key);
  return rows.map(row=>{
    const pair=payouts(row);
    const times=row.quotes.map(q=>q.updated);
    return {away:row.away,home:row.home,times,pair};
  });
}
export function price(n){return n>0?'+'+n:String(n)}
export function heading(rows){
  if(!rows.length) return 'The sample returned zero events.';
  const count=rows.filter(r=>r.pair).length;
  return count+' of '+rows.length+' games passed the two-book check.';
}
