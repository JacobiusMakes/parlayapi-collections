(() => {
  const entries = new URLSearchParams(location.search).getAll('via');
  const signup = document.getElementById('exercise-signup');
  if (signup && entries.length === 1 && entries[0] === 'line-shopper') {
    const target = new URL(signup.href);
    target.searchParams.set('utm_content', 'line_shopper_about');
    signup.href = target.href;
  }
})();

const selector = document.querySelector('#draw');
const table = document.querySelector('#prices');
const summary = document.querySelector('#summary');
const engine = document.querySelector('#engine');
const issueLabels = {missing: 'Missing', repeated: 'Repeated', unpriced: 'Unpriced'};

async function loadText(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Could not load exercise file');
  return response.text();
}

async function start() {
  const [module, input, filter] = await Promise.all([
    import('jq-engine'), loadText('fictional-match.json'), loadText('three-way.jq'),
  ]);
  const jq = await module.loadJq();
  const original = JSON.parse(input);
  const download = document.querySelector('#selected-match');
  let objectUrl;
  function render() {
    const event = structuredClone(original);
    const south = event.bookmakers.find(book => book.key === 'South');
    const outcomes = south.markets.find(market => market.key === 'h2h').outcomes;
    if (['returned', 'duplicate'].includes(selector.value)) outcomes.push({name:'Draw', price:250});
    if (selector.value === 'duplicate') outcomes.push({name:'Draw', price:260});
    if (selector.value === 'unpriced') outcomes.push({name:'Draw'});
    const report = jq.first(event, filter);
    const rows = report.map(book => {
      const row = document.createElement('tr');
      const header = document.createElement('th');
      header.scope = 'row';
      header.textContent = book.book;
      row.append(header);
      for (const quote of book.quotes) {
        const cell = document.createElement('td');
        cell.textContent = quote.issue ? issueLabels[quote.issue] : (quote.price > 0 ? '+' : '') + quote.price;
        row.append(cell);
      }
      return row;
    });
    const count = report.filter(book => !book.issues.length).length;
    const notes = report.flatMap(book => book.issues.map(issue => book.book + ' — ' + issue + '.'));
    const file = new Blob([JSON.stringify(event, null, 2) + '\n'], {type:'application/json'});
    const nextUrl = URL.createObjectURL(file);
    download.href = nextUrl;
    download.download = selector.value === 'missing' ? 'my-soccer-match.json' : 'my-soccer-match-' + selector.value + '.json';
    const command = document.getElementById('python-command');
    if (command) command.textContent = 'python3 line_shopper.py --input ' + download.download;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = nextUrl;
    table.replaceChildren(...rows);
    summary.textContent = count + ' of ' + report.length + ' bookmakers returned one American price for each outcome. ' + notes.join(' ');
  }
  render();
  selector.addEventListener('change', render);
  selector.disabled = false;
  engine.textContent = 'Each selection runs the downloadable jq filter on the fictional match.';
}
start().catch(() => {
  engine.textContent = 'The interactive check could not load. The starting fixture and terminal downloads remain available.';
});
