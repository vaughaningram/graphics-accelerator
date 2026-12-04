import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {cityTriangles,CITY_TRIANGLES,CITY_FRAMES} from '../dist/city.mjs';
import {createEngine} from '../dist/engine.mjs';

const wasmBinary=await readFile(new URL('../dist/rtl-core.wasm',import.meta.url));
const rtl=await createEngine({wasmBinary});
const h=b=>createHash('sha256').update(b).digest('hex').slice(0,16);
const hex=p=>(((p.r<<24)|(p.g<<16)|(p.b<<8)|p.a)>>>0).toString(16).padStart(8,'0');
const bool=Number;
const dir=process.argv[2];
if(dir)await mkdir(dir,{recursive:true});
function capture(frame,nearFirst=true,stalls=false,trace=false){
 rtl.reset();
 const tris=cityTriangles(frame,nearFirst);
 assert.equal(tris.length,CITY_TRIANGLES);
 assert(tris.every(t=>t.vertices.every(v=>v.x>=0&&v.x<64&&v.y>=0&&v.y<64&&v.z>=0&&v.z<=65535)));
 let sent=0,writes=0,rejects=0,cycles=0,quiet=0,prev=null,waited=0,stim=[],observed=[];
 const color=Buffer.alloc(64*64*4), depth=Buffer.alloc(64*64*2,255);
 const canvas=Buffer.alloc(64*64*4);
 for(let k=0;k<4096;k++)canvas.set(k%64%8===0&&(k>>6)%8===0?[29,38,45,255]:[10,16,25,255],4*k);
 for(;cycles<1_000_000&&quiet<2;){
   const ready=!stalls||(cycles%43>12);
   const t=tris[sent]??null,s=rtl.step(t,ready),p=s.pixel;
   if(prev)assert.deepEqual(p,prev,'Valid data must hold under backpressure');
   prev=!ready?p:null;if(prev)waited++;
   if(s.accepted)sent++;
   if(s.events.depthTransfer&&!s.events.depthPass)rejects++;
   if(s.events.outputTransfer){
     assert(p.x>=0&&p.x<64&&p.y>=0&&p.y<64);
     const k=(p.y*64+p.x),rgb=[p.r,p.g,p.b,255];
     assert(p.z<=depth.readUInt16LE(2*k),'Accepted depth cannot increase');
     color.set(rgb,4*k);canvas.set(rgb,4*k);depth.writeUInt16LE(p.z,2*k);
     writes++;
   }
   if(trace){
     stim.push([bool(!!t),bool(ready),...(t?t.vertices.flatMap(v=>[Math.round(v.x*16),Math.round(v.y*16),Math.round(v.z),hex(v)]):Array(12).fill(0)),t?.id??0].join(' '));
     observed.push([s.inReady,s.accepted,s.outValid,s.stages.setup,s.stages.raster,s.stages.interpolate,s.stages.depth,s.events.depthTransfer,s.events.depthPass].map(bool).concat(p?[p.x,p.y,p.z,hex(p),p.id]:[]).concat(bool(s.busy)).join(' '));
   }
   quiet=sent===tris.length&&!(s.busy||s.outValid||s.accepted)?quiet+1:0;
   cycles++;
 }
 assert(quiet===2&&sent===CITY_TRIANGLES&&writes>1000&&rejects>300);
 return {stats:{sent,writes,rejects,cycles,color:h(color),depth:h(depth),canvas:h(canvas),waited},stim,observed};
}
const static0=capture(0,true,false,!!dir), stalled=capture(0,true,true), rev=capture(0,false,false), rotated=capture(14);
assert.equal(static0.stats.color,stalled.stats.color);
assert.equal(static0.stats.depth,stalled.stats.depth);
assert(stalled.stats.waited>0&&stalled.stats.cycles>static0.stats.cycles);
assert.equal(static0.stats.depth,rev.stats.depth);
assert.equal(static0.stats.canvas,rev.stats.canvas);
assert.notEqual(static0.stats.color,rotated.stats.color);
assert.equal(static0.stats.color,capture(CITY_FRAMES).stats.color);
if(dir){
 await writeFile(dir+'/stimuli.txt',static0.stim.join('\n')+'\n');
 await writeFile(dir+'/wasm.txt',static0.observed.join('\n')+'\n');
}
console.log(JSON.stringify({initial:static0.stats,reverse:rev.stats,stalled:stalled.stats,rotated:rotated.stats},null,2));
