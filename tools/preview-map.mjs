// Run node tools/preview-map.mjs after adding a guide under docs/.
import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
const root=new URL('../docs/',import.meta.url);
const base='https://jacobiusmakes.github.io/parlayapi-collections/';
export function pages(){
  return readdirSync(root,{recursive:true}).filter(name=>/(^|\/)index\.html$/.test(name.replaceAll('\\','/'))).sort().map(name=>{
    const doc=readFileSync(new URL(name.replaceAll('\\','/'),root),'utf8');
    const links=Array.from(doc.matchAll(/<link\s+rel="canonical"\s+href="([^"]+)"/g),m=>m[1]);
    const url=new URL(name.replaceAll('\\','/').replace(/index\.html$/,''),base).href;
    if(links.length!==1 || links[0]!==url || /noindex/i.test(doc)) throw Error('Check canonical URL and index settings in '+name);
    return url;
  });
}
export function sitemap(){
  const nodes=pages().map(url=>'  <url><loc>'+url.replaceAll('&','&amp;')+'</loc></url>');
  return ['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">', ...nodes,'</urlset>',''].join('\n');
}
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  writeFileSync(new URL('sitemap.xml',root),sitemap());
}
