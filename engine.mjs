import createVerilatedModule from './rtl-core.mjs';

// Only packs raw ports and decodes results. No JS rendering/rasterization.
function integer(n, min, max, fallback = 0) {
    return Math.min(max, Math.max(min, Math.round(Number.isFinite(n) ? n : fallback)));
}
const q4 = n => integer(n * 16, -32768, 32767);
const pack = ({r,g,b,a}) =>
    ((integer(r,0,255) << 24) | (integer(g,0,255) << 16) |
    (integer(b,0,255) << 8) | integer(a,0,255,255)) >>> 0;

export async function createEngine(moduleOptions={}) {
    const m = await createVerilatedModule(moduleOptions);
    const inputOffset = m._rtl_input() >>> 2;
    const outputOffset = m._rtl_output() >>> 2;
    let activeInput = null;
    let haveRun = false;
    const reset = () => { m._rtl_reset(); activeInput = null; haveRun = false; };
    reset();
    return {
        reset,
        step(triangle=null,ready=true) {
            if (triangle !== null) {
                const vertices = triangle.vertices;
                if (!Array.isArray(vertices) || vertices.length !== 3) throw new TypeError('Expected exactly 3 vertices');
                const input = m.HEAPU32.subarray(inputOffset,inputOffset+13);
                for(let i=0;i<3;i++){
                    const v=vertices[i], j=i*4;
                    input[j]=q4(v.x); input[j+1]=q4(v.y); input[j+2]=integer(v.z,0,65535); input[j+3]=pack(v);
                }
                input[12]=integer(triangle.id,0,255);
            }
            const bits = m._rtl_step(triangle !== null ? 1 : 0,ready ? 1 : 0);
            const accepted = Boolean(bits & 2);
            const outValid = Boolean(bits & 4);
            const busy = Boolean(bits & 8);
            let pixel = null;
            if (outValid) {
                const view = m.HEAPU32;
                const rgba = view[outputOffset+3];
                pixel={x:view[outputOffset],y:view[outputOffset+1],z:view[outputOffset+2],r:rgba>>>24,g:(rgba>>>16)&255,b:(rgba>>>8)&255,a:rgba&255,id:view[outputOffset+4]};
            }
            if(accepted) { activeInput=triangle.id; haveRun=true; }
            const done = haveRun && !busy;
            if(done) activeInput=null;
            return {inReady:Boolean(bits&1),accepted,outValid,pixel,busy,done,activeInput,
                stages:{setup:Boolean(bits&16),raster:Boolean(bits&32),interpolate:Boolean(bits&64),depth:Boolean(bits&128)},
                events:{rasterTransfer:Boolean(bits&256),depthTransfer:Boolean(bits&512),depthPass:Boolean(bits&1024), outputTransfer:outValid && Boolean(ready)}
            };
        }
    };
}
