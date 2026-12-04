import assert from 'node:assert/strict';
import {tickBatch} from '../dist/pace.mjs';
for(const scene of ['city','mesh','single','overlap','reverse']){
 const base=tickBatch(scene,false).count;
 let total=0,carry=0;
 for(let frame=0;frame<10;frame++){
   const r=tickBatch(scene,true,carry);
   carry=r.carry;total+=r.count;
 }
 assert.equal(total,base);
 assert.equal(carry,0);
}
console.log('All scenes issue exactly one tenth the normal cycles per browser animation-frame interval, averaged over 10 callbacks.');
let orbitTotal=0,orbitCarry=0;
for(let i=0;i<10;i++){
 const r=tickBatch('city',true,orbitCarry,true);orbitCarry=r.carry;orbitTotal+=r.count;
}
assert.equal(orbitTotal,tickBatch('city',false,0,true).count);
const {orbitWait,ORBIT_HOLD_MS,ORBIT_MIN_FRAME_MS}=await import('../dist/pace.mjs');
assert.equal(orbitWait(25)+25,ORBIT_MIN_FRAME_MS);
assert.equal(orbitWait(120),0);
assert(ORBIT_HOLD_MS>=800);
console.log('Orbit waits for its minimum display interval without skipping late views.');
