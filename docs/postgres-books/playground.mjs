// The link contains only the public teaching fixture from this directory.
const run = document.getElementById('playground');
async function loadDemo() {
  const responses = await Promise.all(['required-books.sql','fictional-events.json'].map(path => fetch(path)));
  if (responses.some(response => !response.ok)) throw new Error('Missing demo file');
  const sql = await responses[0].text();
  const events = await responses[1].json();
  const literal = JSON.stringify(events).replaceAll("'", "''");
  const demo = sql.replace('$1::jsonb', () => "'" + literal + "'::jsonb")
                  .replace('$2::text[]', "ARRAY['draftkings','fanduel']::text[]");
  const bytes = new TextEncoder().encode(demo);
  const hash = btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/, '');
  run.href = 'https://aviv-rs.github.io/pg-sandbox/#q=' + hash;
  run.hidden = false;
}
loadDemo().catch(() => {
  document.getElementById('fallback').textContent = 'Download the SQL and fictional events below to run the exercise locally.';
});
