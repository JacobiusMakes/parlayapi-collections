import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const url='https://jacobiusmakes.github.io/parlayapi-collections/es/cuotas-futbol/';
const dir='docs/es/cuotas-futbol/';
test('The calculator is reachable from discovery and the jq lesson',()=>{
 for(const f of ['docs/soccer-draw/index.html','README.md','docs/index.html','docs/llms.txt','docs/sitemap.xml'])
  assert.ok(read(f).includes('es/cuotas-futbol/'),f);
 const html=read(dir+'index.html');
 assert.ok(html.includes('<html lang="es">'));
 assert.ok(html.includes('rel="canonical" href="'+url+'"'));
 assert.ok(!/<form\b|\bautofocus\b/i.test(html));
 assert.equal((html.match(/<input [^>]*disabled/g)||[]).length,3);
 assert.ok(html.includes('id="read" disabled'));
});
test('Signup preserves either the free EPL project or the chosen monthly tier',()=>{
 const links=Array.from(read(dir+'index.html').matchAll(/href="(https:\/\/parlay-api.com\/signup\?[^"]+)"/g), m=>new URL(m[1].replaceAll('&amp;','&')));
 assert.equal(links.length,2);
 const [free,paid]=links;
 const tags={utm_source:'github_pages',utm_medium:'developer_tool',utm_campaign:'cuotas_futbol'};
 assert.deepEqual(Object.fromEntries(free.searchParams),{...tags,utm_content:'proyecto_1x2',next:'/playground?sport=soccer_epl&markets=h2h&interval=15&hours=6&days=30&live=0#project'});
 assert.deepEqual(Object.fromEntries(paid.searchParams),{...tags,utm_content:'monthly_starter',tier:'starter',billing_interval:'month'});
});
