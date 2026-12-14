import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pages,sitemap} from '../tools/preview-map.mjs';
const base='https://jacobiusmakes.github.io/parlayapi-collections/';
const read=path=>readFileSync(new URL('../docs/'+path,import.meta.url),'utf8');
const html=read('index.html');
const links=Array.from(html.matchAll(/\shref="([^"]+)"/g),m=>new URL(m[1],base).href);
test('published sitemap follows all canonical guides',()=>{
  assert.equal(sitemap(),read('sitemap.xml'),'Run node tools/preview-map.mjs');
  assert.equal(pages().length,new Set(pages()).size);
  for(const url of pages()){
    assert.ok(!new URL(url).search);
    assert.ok(links.includes(url),url);
  }
});
test('plain text examples link to real guides and the two public operations',()=>{
  const text=read('llms.txt');
  for(const [,url] of text.matchAll(/\]\((https:\/\/[^)]+)\)/g)){
    if(url.startsWith(base)) assert.ok(pages().includes(url),url);
  }
  const spec=JSON.parse(readFileSync(new URL('../openapi/sports-data-preview.json',import.meta.url)));
  const api=spec.servers[0].url;
  for(const [path,op] of Object.entries(spec.paths)){
    if(path.includes('{sport_key}')){
      const supported=op.get.parameters.find(p=>p.name==='sport_key').schema.enum;
      for(const sport of ['basketball_nba','americanfootball_nfl','icehockey_nhl']){
        assert.ok(supported.includes(sport));
        assert.ok(text.includes(api+path.replace('{sport_key}',sport)));
      }
    } else assert.ok(text.includes(api+path+'?'));
  }
});
test('the console and project links work without any account data in the URL',()=>{
  const account=links.filter(s=>s.startsWith('https://parlay-api.com/signup'));
  assert.equal(account.length,1);
  const params=new URL(account[0].replaceAll('&amp;','&')).searchParams;
  assert.deepEqual(Object.fromEntries(params),{utm_source:'github_pages',utm_medium:'api_reference',utm_campaign:'sports_data_preview',utm_content:'browser_console'});
  for(const name of ['requests','guides','node-preview','status','swagger-ui']){
    assert.equal(html.split('id="'+name+'"').length,2);
  }
});
