import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {createEngine} from '../dist/engine.mjs';

const input = process.argv[2];
const wasmBinary = await readFile(new URL('../dist/rtl-core.wasm', import.meta.url));
const engine = await createEngine({wasmBinary});
const rgb = (r,g,b) => ({r,g,b,a:255});
const triangle = (id, depths, position, colors) => ({
    id, vertices:position.map(([x,y],i)=>({x,y,z:depths[i],...colors[i]}))
});
const color1 = [rgb(255,0,0),rgb(0,255,0),rgb(0,0,255)];
const color2 = [rgb(255,171,0),rgb(0,255,171),rgb(171,0,255)];
const color3 = [rgb(83,235,239),rgb(255,255,255),rgb(134,52,249)];
const same = [[6.25,7],[39,9.5],[21,34]];
const tris = [
    triangle(1,[11000,12000,13000],same,color1),
    triangle(2,[21000,22000,23000],same,color2), // all covered pixels should fail greater-depth test
    triangle(3,[1000,2000,3000],same,color3), // replaces every matching sample
    triangle(4,[500,700,900],[[-11.5,10],[16,63],[38,-2]],color1), // clipped, opposite winding
    triangle(5,[0,0,0],[[3,3],[8,8],[12,12]],color2), // degenerate
];
const phex = p => (((p.r<<24)|(p.g<<16)|(p.b<<8)|p.a)>>>0).toString(16).padStart(8,'0');
const bool = Number;
const stim=[], expected=[], histogram={};
let cursor=0, held=null, stalled=0, reject=0, accepted=0;
for (let i=0;i<32000;i++){
    const t = tris[cursor]||null;
    const ready = !(i%41<9 || i%103===15);
    const p = engine.step(t,ready);
    if (p.accepted) {accepted++; cursor++;}
    if (p.events.depthTransfer && !p.events.depthPass) reject++;
    if (held) assert.deepEqual(p.pixel,held,'output held stable until accepted');
    if (p.outValid && !ready) {held=p.pixel; stalled++;} else held=null;
    if (p.outValid && ready) histogram[p.pixel.id]=(histogram[p.pixel.id]||0)+1;
    const coords=t?.vertices.flatMap(v=>[v.x*16,v.y*16,v.z,phex(v)])||[0,0,0,0,0,0,0,0,0,0,0,0];
    stim.push([bool(t!==null),bool(ready),...coords,t?.id||0].join(' '));
    const values = [p.inReady,p.accepted,p.outValid,p.stages.setup,p.stages.raster,p.stages.interpolate,p.stages.depth,p.events.depthTransfer].map(bool);
    if(p.outValid) values.push(p.pixel.x,p.pixel.y,p.pixel.z,phex(p.pixel),p.pixel.id);
    expected.push([...values,bool(p.busy)].join(' '));
    if (cursor===tris.length && p.done) break;
}
assert.equal(accepted,5);
assert(histogram[1]>0);
assert.equal(histogram[1],histogram[3]);
assert.equal(histogram[2],undefined);
assert(histogram[4]>0);
assert.equal(histogram[5],undefined);
assert.equal(reject,histogram[1]);
assert(stalled>0);
if (input) {
    const actual=(await readFile(input,'utf8')).split('\n').filter(x=>/^\d/.test(x));
    assert.equal(actual.length,expected.length);
    for(let i=0;i<expected.length;i++) assert.equal(actual[i].trim(),expected[i],`Cycle ${i}`);
    console.log('WASM and Icarus RTL simulation match exactly on every observed cycle.');
} else {
    await writeFile('stimuli.txt',stim.join('\n')+'\n');
}
console.log(JSON.stringify({cycles:stim.length,accepted,stalled,depthRejected:reject,pixelOutputsById:histogram}));
