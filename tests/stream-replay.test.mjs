import {test} from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {replay} from "../docs/stream-replay/replay.mjs";

const dir = new URL("../docs/stream-replay/", import.meta.url);
const input = JSON.parse(readFileSync(new URL("possession.json", dir)));
const base = input[0], row = base.rows[0];
const update = (...rows) => ({second:1,kind:"update",rows});
const prices = seq => replay(seq).map(r=>r.display);
const cases = [
  ["all states", input, [115,null,-105,null,null,null,-110]],
  ["missing side price", [base,update({...row, home_ml:null})], [115,null]],
  ["boolean price", [base,update({...row,home_ml:true})], [115,null]],
  ["invalid price", [base,update({...row,home_ml:90})], [115,null]],
  ["fractional price", [base,update({...row,home_ml:110.5})], [115,null]],
  ["different game", [base,update({...row,event_id:"game-8",home_ml:150})], [115,115]],
  ["different book", [base,update({...row,bookmaker:"West",home_ml:140})], [115,115]],
  ["wrong team", [base,update({...row,home_team:"West"})], [115,null]],
  ["competing rows", [base,update(row,row)], [115,null]],
  ["explicit withdrawal", [base,update({...row,action:"remove"})], [115,null]],
  ["unavailable", [base,update({...row,available:false})], [115,null]],
  ["empty update", [base,update()], [115,115]],
  ["no seed", [update(row)], [null]],
  ["partial", [base,input[5],{second:25,kind:"update",rows:[row]}], [115,null,null]],
  ["no resume", [base,input[4],{second:25,kind:"update",rows:[row]}], [115,null,null]],
  ["empty seed", [base,{...base,second:2,rows:[]}], [115,null]]
];
for (const [label,seq,wanted] of cases) test(label,()=>assert.deepEqual(prices(seq),wanted));
test("age boundary",()=>{
  assert.equal(replay(input,7)[1].display,null);
  assert.equal(replay(input,8)[1].display,115);
  assert.deepEqual(replay(input,15).map(r=>r.display),[115,115,-105,null,null,null,-110]);
});
test("bad clocks, frames and limits",()=>{
  for (const v of [true,-1,1.1,NaN,Infinity]) assert.throws(()=>replay(input,v));
  for(const seq of [[base,base],[base,{second:1,kind:"?"}],[base,{second:1,kind:"update"}]]) assert.throws(()=>replay(seq));
});
test("Python and JS agree across every step",()=>{
  const checks = cases.flatMap(([,seq])=>[0,5,7,8,15].map(t=>[seq,t]));
  const py = spawnSync("python3",["-B","-c",[
    "import sys, json, replay",
    "print(json.dumps([replay.replay(seq,t) for seq,t in json.load(sys.stdin)]))"
  ].join("\n")],{cwd:fileURLToPath(dir),input:JSON.stringify(checks),encoding:"utf8"});
  assert.equal(py.status,0,py.stderr);
  assert.deepEqual(JSON.parse(py.stdout),checks.map(([seq,t])=>replay(seq,t)));
});
