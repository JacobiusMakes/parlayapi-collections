// Fictional test double. No accounts, stored credentials, network or real licence decisions.
// Run the six independent cases locally with: node trial.mjs
const fixture = Object.freeze({
  id: 'fictional-basketball-01',
  home: 'Foxes', away: 'Comets',
  books: Object.freeze([
    {key:'A', home:-120, away:110}, {key:'B', home:-118, away:108}
  ].map(Object.freeze))
});
const policy = Object.freeze({tenant:'studio', exampleId:fixture.id, market:'h2h',
  audience:'internal', surface:'desk', unitCost:3});

// Replace only behind a server boundary, with authorization independent of end-user input.
// This stand-in represents a single private ingestion attempt. No raw rows leave run().
function readFixture(missing) {
  return missing ? {...fixture, books:fixture.books.slice(0,1)} : fixture;
}
function usable(data) {
  return data.id===policy.exampleId && data.books.length===2 && ['A','B'].every(k=>{
    const found=data.books.filter(row=>row.key===k);
    return found.length===1 && [found[0].home,found[0].away].every(
      n=>Number.isSafeInteger(n) && Math.abs(n)>=100);
  });
}
const outcomes = {
  guest: 'No verified user. Ask the user to sign in.',
  tenant: 'Wrong organization. The project belongs to another account.',
  rights: 'Client work needs a separate signed agreement. Stop before requesting data.',
  budget: 'Two units remain. A request costs three in this example.',
  incomplete: 'Source B is missing. Withhold the comparison and keep the attempted cost.',
  internal: 'Both fictional sources have both prices. Show a count on the internal desk only.'
};
export const examples = Object.freeze({
  client: 'Client dashboard', guest:'Signed out', tenant:'Wrong organization',
  budget:'Insufficient budget', missing:'Missing source', internal:'Internal analyst'
});
export function createTrial(units=5) {
  if (!Number.isSafeInteger(units) || units<0) throw new RangeError('Invalid budget');
  return function run(id) {
    if (typeof id !== "string" || !Object.hasOwn(examples,id)) throw new Error('Unknown example');
    // Simulate a trusted session result. No login or authorisation is implemented here.
    const user = id==='guest' ? null : {tenant:id==='tenant'?'other':'studio'};
    const request = {id:fixture.id, market:'h2h', audience:id==='client'?'client':'internal',
      surface:id==='client'?'portal':'desk'};
    let attempts=0;
    const finish=(status,view=null)=>({status,reason:outcomes[status],attempts,remaining:units,view});
    if (!user) return finish('guest');
    if (user.tenant!==policy.tenant) return finish('tenant');
    if (request.audience!==policy.audience || request.surface!==policy.surface ||
        request.market!==policy.market || request.id!==policy.exampleId) return finish('rights');
    if (units<policy.unitCost) return finish('budget');
    // A shared service would reserve this budget atomically before attempting a request.
    units-=policy.unitCost;
    attempts++;
    const response=readFixture(id==='missing');
    if (!usable(response)) return finish('incomplete');
    return finish('internal',{completeSources:2});
  };
}
export function replay(id) {
  return createTrial(id==='budget'?2:5)(id);
}
if (typeof document === 'undefined' && typeof process !== 'undefined' && process.argv[1]) {
  const {pathToFileURL}=await import('node:url');
  if (import.meta.url===pathToFileURL(process.argv[1]).href) {
    for (const id of Object.keys(examples)) console.log(id, JSON.stringify(replay(id)));
  }
}
