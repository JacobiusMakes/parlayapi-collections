import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const page = readFileSync(new URL('../docs/odds-api-cost/index.html', import.meta.url), 'utf8');
const engine = page.split('<script id="model">')[1].split('</script>')[0];
const handler = page.slice(page.indexOf('function jumpWithinSchedule('), page.indexOf('  function restore()'));
const schedule = '#schedule-v1/nba/5/8/30/3/h2h-spreads-totals';

function jump(hash, options = {}) {
  const actions = [];
  const section = {
    focus(opts) {assert.equal(this.tabIndex, -1); assert.equal(opts.preventScroll,true); actions.push('focus')},
    scrollIntoView() {actions.push('scroll')}
  };
  const state = {keep:true};
  let click;
  const link = {
    hash:options.anchor || '#prices', target:options.target, hasAttribute:() => !!options.download,
    addEventListener(type,fn) {assert.equal(type,'click'); click=fn}
  };
  runInNewContext(engine+handler, {
    location:{hash}, URLSearchParams,
    document:{querySelectorAll(selector) {assert.equal(selector,'a[href^="#"]'); return [link]}},
    el(id) {assert.equal(id,link.hash.slice(1)); return options.missing ? null : section},
    history:{state,pushState(...args) {
      if(options.blocked) throw Error('blocked');
      actions.push(args);
    }}
  });
  click({button:0, currentTarget:link, preventDefault(){actions.push('prevent')}, ...options});
  return actions;
}

test('all section links remain native anchors and preserve an active schedule on ordinary or keyboard clicks',()=>{
  const links = Array.from(page.matchAll(/<a [^>]*href="(#[^"]+)"/g), m=>m[1]);
  const schedules=links.filter(hash=>hash.startsWith('#schedule-v1/'));
  assert.deepEqual(schedules,['#schedule-v1/epl/1/2/8/1/h2h','#schedule-v1/epl/1/2/9/1/h2h']);
  for(const anchor of schedules) {
    assert.ok(!page.includes('id="'+anchor.slice(1)+'"'));
    assert.deepEqual(jump(schedule,{anchor,missing:true}),[]);
  }
  const anchors=links.filter(hash=>!schedules.includes(hash));
  assert.deepEqual(anchors,['#nfl-board','#switch-cost','#prices','#prices','#prices','#decision']);
  for(const anchor of anchors) {
    assert.ok(page.includes('id="'+anchor.slice(1)+'"'));
    for(const detail of [0,1]) assert.deepEqual(jump(schedule,{anchor,detail}),['prevent',[{keep:true},''],'focus','scroll']);
  }
  assert.deepEqual(jump(schedule,{blocked:true}),['prevent','focus','scroll']);
});
test('unrelated or broken schedules, modifier keys and nonstandard clicks stay native',()=>{
  for(const hash of ['', '#switch-cost', '#schedule', schedule+'/', schedule+'?q']) assert.deepEqual(jump(hash),[]);
  for(const options of [{metaKey:true},{ctrlKey:true},{altKey:true},{shiftKey:true},{button:1},{button:2},
    {missing:true},{target:'_blank'},{download:true},{defaultPrevented:true}]) assert.deepEqual(jump(schedule,options),[]);
});
