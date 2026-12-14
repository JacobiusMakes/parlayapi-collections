// American moneylines, USD cents. Round each winning return before comparing.
export const sports = {nba:'basketball_nba', nfl:'americanfootball_nfl', nhl:'icehockey_nhl'};

export function parsePrice(text) {
  const raw=String(text).trim().replace(/^−/,'-');
  if(!/^[+-]?[1-9]\d{2,3}$/.test(raw) || Math.abs(Number(raw))>5000) return null;
  return Number(raw);
}
export function parseStake(text) {
  const match=/^(0|[1-9]\d{0,4})(?:\.(\d{1,2}))?$/.exec(String(text).trim());
  if(!match) return null;
  const cents=Number(match[1])*100+Number((match[2]||'').padEnd(2,'0'));
  return cents>=1 && cents<=1000000 ? cents : null;
}
export function compare(stake,a,b) {
  if(!Number.isSafeInteger(stake)||stake<1||stake>1000000||
     ![a,b].every(p=>Number.isSafeInteger(p)&&parsePrice(p)===p)) return null;
  const returns=[a,b].map(p=>stake+Math.round(p>0 ? stake*p/100 : stake*100/(-p)));
  return {stake,prices:[a,b],returns,gap:Math.abs(returns[0]-returns[1])};
}
export function fromHash(hash) {
  const match=/^#(nba|nhl|nfl)\/([1-9]\d{0,6})\/(-?[1-9]\d{2,3})\/(-?[1-9]\d{2,3})$/.exec(hash);
  if(!match) return null;
  const card=compare(...match.slice(2).map(Number));
  return card && {...card,sport:match[1]};
}
export function fragment(sport,card) {
  if(!Object.hasOwn(sports,sport)||!compare(card.stake,...card.prices)) throw new Error('Invalid comparison');
  return '#'+[sport,card.stake,...card.prices].join('/');
}
