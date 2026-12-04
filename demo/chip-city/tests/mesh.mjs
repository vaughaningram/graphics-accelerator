import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createEngine} from '../dist/engine.mjs';
import {meshTriangles,packTriangle,POSES,MESH_TRIANGLES} from '../dist/scenes.mjs';

const engine=await createEngine({wasmBinary:await readFile(new URL('../dist/rtl-core.wasm',import.meta.url))});
function run(pose,nearFirst,stalled=false){
  engine.reset();
  const geometry=meshTriangles(pose,nearFirst);
  assert.equal(geometry.length,MESH_TRIANGLES);
  assert.equal(new Set(geometry.map(t=>t.id)).size,MESH_TRIANGLES);
  assert(geometry.every(t=>t.vertices.every(v=>v.x>=0&&v.x<64&&v.y>=0&&v.y<64&&v.z>=0&&v.z<=65535)));
  const queue=geometry.map(packTriangle);
  const buf=new Uint8Array(64*64*4), depth=new Uint16Array(64*64).fill(65535);
  let inCount=0,writes=0,rejects=0,held=null,done=false,cycles=0;
  for(;cycles<1000000;cycles++){
    const ready=!stalled||cycles%23>4;
    const step=engine.step(queue[inCount]??null,ready);
    if(held)assert.deepEqual(step.pixel,held,'output stable when backpressured');
    held=!ready?step.pixel:null;
    if(step.accepted)inCount++;
    if(step.events.depthTransfer&&!step.events.depthPass)rejects++;
    if(step.events.outputTransfer){
      writes++;
      const {x,y,z,r,g,b,a}=step.pixel, k=y*64+x;
      assert(x>=0&&x<64&&y>=0&&y<64);
      assert(z<=depth[k],'accepted fragment does not increase depth');
      depth[k]=z;buf.set([r,g,b,a],k*4);
    }
    if(inCount===queue.length&&step.done&&!step.outValid){done=true;break}
  }
  assert(done);assert.equal(inCount,MESH_TRIANGLES);
  assert(writes>500);if(nearFirst)assert(rejects>25);
  const coverage=depth.reduce((n,x)=>n+Number(x!==65535),0);
  const hash=createHash('sha256').update(buf).digest('hex').slice(0,12);
  return {cycles:cycles+1,writes,rejects,coverage,hash,depth};
}
const views=new Set();
for(let pose=0;pose<POSES.length;pose++){
  const far=run(pose,false), near=run(pose,true), stalled=run(pose,false,true);
  assert.equal(far.hash,stalled.hash);
  assert(stalled.cycles>far.cycles);
  assert.deepEqual(far.depth,near.depth,'nearest depth independent of input order');
  assert.equal(far.hash,near.hash,'test views have identical final RGB framebuffer in either submission order');
  assert(near.writes<far.writes);
  views.add(far.hash);
  for(const result of [far,near,stalled])delete result.depth;
  console.log(JSON.stringify({pose:pose+1,far,near,stalled}));
}
assert.equal(views.size,POSES.length,'each rotation should change the actual framebuffer');
