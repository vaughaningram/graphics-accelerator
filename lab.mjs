import {tickBatch, orbitWait, ORBIT_HOLD_MS, ORBIT_ANGLE_STEP} from './pace.mjs';
import {cityTriangles, CITY_TRIANGLES, CITY_FRAMES} from './city.mjs';
import {meshTriangles, packTriangle, POSES, MESH_TRIANGLES} from './scenes.mjs';
const el = id => document.getElementById(id);
const view = el('screen'), ctx = view.getContext('2d', {alpha:false});
const pixels = ctx.createImageData(64,64);
const presets = [
  [{x:6,y:8,z:35000,color:'#ff477e'},{x:56,y:13,z:35000,color:'#feab61'},{x:30,y:56,z:35000,color:'#955dfe'}],
  [{x:9,y:45,z:8000,color:'#08d9bc'},{x:47,y:6,z:8000,color:'#5c8aff'},{x:55,y:55,z:8000,color:'#baed79'}],
];
let scene=structuredClone(presets), selected=0, mode='city', engine, queue=[], pose=0, cityFrame=0, slow=false, clockCarry=0, auto=false;
const depth=ctx.createImageData(64,64);
const lastColor=ctx.createImageData(64,64), lastDepth=ctx.createImageData(64,64);
const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
let orbitStart=0, orbitTimer, startupFrame=false, hasCompleteFrame=false;
let netDepth=el('depth-view').checked;
let cycles=0, sent=0, accepted=0, rejected=0, cursor=0, quiet=0, playing=false, finished=false, last='—', io=['– / –','– / –'], failure=false, stages={}, frameJob=0;
const buildQueue=()=>mode==='city' ? cityTriangles(cityFrame,el('city-near').checked) : mode==='mesh' ? meshTriangles(pose,el('near-first').checked).map(packTriangle) :
  (mode==='single'?[0]:mode==='reverse'?[1,0]:[0,1]).map(i=>packTriangle({id:i+1,vertices:scene[i]}));
const format=new Intl.NumberFormat('en-US');
function background(draw=true){
  for(let k=0;k<4096;k++){
    const x=k%64,y=k>>6, bright=(x%8===0&&y%8===0), i=k*4;
    const bg=bright?[29,38,45,255]:[10,16,25,255];
    pixels.data.set(bg,i);depth.data.set(bg,i);
  }
  if(draw)flush();
}
function flush({committed=false}={}){
  const showDepth=mode==='city'&&netDepth;
  ctx.putImageData(committed&&hasCompleteFrame?(showDepth?lastDepth:lastColor):(showDepth?depth:pixels),0,0);
}
function stopOrbit(){
  auto=false;clearTimeout(orbitTimer);
}
function scheduleOrbit(job,delay){
  clearTimeout(orbitTimer);
  orbitTimer=setTimeout(()=>{if(auto&&job===frameJob)nextOrbitFrame()},delay);
}
function ui(){
  el('cycle').textContent=format.format(cycles);el('submitted').textContent=format.format(sent);el('pixels').textContent=format.format(accepted);el('rejected').textContent=format.format(rejected);
  el('ti').textContent=io[0];el('po').textContent=io[1];el('last').textContent=last;
  const state=!engine?'Loading simulator':failure?'Stopped':auto?(slow?'Auto-rotate at 0.1×':'Auto-rotating'):playing?(el('stall').checked?'Clocking · stalled':slow?'Running at 0.1×':'Running'):finished?'Frame complete':cycles?'Paused':'Ready';
  if(el('state').textContent!==state)el('state').textContent=state;
  for(const card of document.querySelectorAll('[data-stage]')){
    const active=!!stages[card.dataset.stage];
    card.classList.toggle('stage-active',active);
    card.querySelector('.stage-label').textContent=active?'Active':'Idle';
  }
  el('run').textContent=playing||auto?'Pause':finished?'Rerun':'Run';el('step').disabled=!engine||playing||auto||finished;el('run').disabled=!engine||failure;el('reset').disabled=!engine;
  el('auto-rotate').disabled=!engine||failure||mode!=='city';
  el('orbit-controls').hidden=mode!=='city';
  el('auto-rotate').setAttribute('aria-pressed',String(auto));
  el('slow').setAttribute('aria-pressed',String(slow));
  el('pose').textContent=(pose+1)+' / '+POSES.length;
}
function reset({continueAuto=false,keepDisplay=false}={}){
  clearTimeout(orbitTimer);
  startupFrame=false;
  if(!continueAuto)stopOrbit();
  if(!keepDisplay)hasCompleteFrame=false;
  clockCarry=0;
  if(engine)engine.reset();
  cycles=sent=accepted=rejected=cursor=quiet=0;playing=finished=failure=false;stages={};frameJob++;last='—';io=['– / –','– / –'];
  queue=buildQueue();el('error').hidden=true;background(!keepDisplay);if(!keepDisplay)ui();
}
function renderEditor(){
  const box=el('editor');box.replaceChildren();
  for(const heading of ['Vertex','X','Y','Depth','Color']){
    const s=document.createElement('span');s.className='label';s.textContent=heading==='Vertex'?'Vtx':heading;box.append(s);
  }
  scene[selected].forEach((vertex,i)=>{
    const row=document.createElement('span');row.className='label';row.textContent='V'+i;box.append(row);
    for(const field of ['x','y','z','color']){
      const inp=document.createElement('input');
      inp.setAttribute('aria-label',`Vertex ${i} ${field==='z'?'depth':field.toUpperCase()}`);
      inp.type=field==='color'?'color':'number';
      if(inp.type==='number'){inp.min='0';inp.max=field==='z'?'65535':'63';inp.step=field==='z'?'1':'0.0625'}
      inp.value=vertex[field];
      inp.addEventListener('change',()=>{
        if(inp.type==='color')vertex[field]=inp.value;
        else if(inp.value!==''&&Number.isFinite(inp.valueAsNumber))vertex[field]=Math.round(Math.max(0,Math.min(Number(inp.max),inp.valueAsNumber))/Number(inp.step))*Number(inp.step);
        inp.value=vertex[field];reset();
      });
      box.append(inp);
    }
  });
  for(const btn of document.querySelectorAll('[data-tri]')){btn.setAttribute('aria-pressed',String(Number(btn.dataset.tri)===selected));btn.disabled=mode==='single'&&btn.dataset.tri==='1'}
}
function setMode(next){
  mode=next;scene=structuredClone(presets);selected=0;
  for(const btn of document.querySelectorAll('[data-mode]'))btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));
  el('preset-note').textContent={
    city:CITY_TRIANGLES+' triangles per frame. Switch to RTL depth to see what the pipeline stores.',
    mesh:MESH_TRIANGLES+' triangles form this torus. Rotate the mesh or reverse the depth sort to give the same RTL a different input stream.',
    overlap:'Far triangle first, near triangle second. Nearer pixels can replace farther ones.',
    reverse:'Near triangle first, far triangle second. Watch the pixel count change without changing final visibility.',
    single:'One triangle with a different color at every vertex. The RTL interpolates them across its surface.',
  }[mode];
  el('city-controls').hidden=mode!=='city';el('mesh-controls').hidden=mode!=='mesh';el('triangle-controls').hidden=mode==='mesh'||mode==='city';
  renderEditor();reset();if(engine)play();
}
function fail(err){
  failure=true;playing=false;stopOrbit();el('error').hidden=false;
  el('error').textContent=err?.message||'The simulation could not start.';ui();
  if(!engine)el('state').textContent='Simulator unavailable';
}
function tick(){
  if(finished)return;
  const triangle=queue[cursor]??null;
  const ready=!el('stall').checked, result=engine.step(triangle,ready);cycles++;
  stages=result.stages??{};
  if(result.events?.depthTransfer&&!result.events.depthPass)rejected++;
  if(result.accepted){cursor++;sent++}
  io=[`${Number(!!triangle)} / ${Number(!!result.inReady)}`,`${Number(!!result.outValid)} / ${Number(ready)}`];
  if(result.pixel&&ready){
    const {x,y,r,g,b,z,id}=result.pixel;
    if(x>=0&&x<64&&y>=0&&y<64){
      const i=(y*64+x)*4, t=Math.max(0,Math.min(1,(z-15500)/34000));
      pixels.data.set([r,g,b,255],i);
      depth.data.set([Math.round(219-173*t),Math.round(252-133*t),Math.round(239-t),255],i);
    }
    accepted++;last=`(${x}, ${y}) · z ${z} · #${id}`;
  }
  if(cursor===queue.length&&!(result.busy||result.outValid||result.accepted)){if(++quiet>=2){finished=true;playing=false}}else quiet=0;
  if(cycles>=1000000&&!finished){fail(new Error('Cycle limit reached. Reset the scene or release output stall.'))}
}
function loop(job){
  if(!playing||job!==frameJob)return;
  try{
    const budget=tickBatch(mode,slow,clockCarry,auto||startupFrame);clockCarry=budget.carry;
    for(let i=0;i<budget.count&&playing;i++)tick();
    if(finished&&!failure&&mode==='city'){
      lastColor.data.set(pixels.data);
      lastDepth.data.set(depth.data);
      hasCompleteFrame=true;
    }
    if(!auto||finished){flush();ui()}
    if(playing)requestAnimationFrame(()=>loop(job));
    else if(finished&&auto)scheduleOrbit(job,startupFrame?ORBIT_HOLD_MS:orbitWait(performance.now()-orbitStart));
    if(finished)startupFrame=false;
  }catch(e){fail(e)}
}
function play(update=true){playing=true;const job=++frameJob;if(update)ui();requestAnimationFrame(()=>loop(job))}
el('run').onclick=()=>{if(playing||auto){stopOrbit();playing=false;startupFrame=false;frameJob++;flush();ui();return}if(finished)reset();play()};
el('step').onclick=()=>{try{tick();flush();ui()}catch(e){fail(e)}};
el('reset').onclick=()=>reset();
el('stall').onchange=()=>{if(auto){stopOrbit();flush()}ui()};
el('slow').onclick=()=>{slow=!slow;clockCarry=0;ui()};
el('depth-view').onchange=()=>{netDepth=el('depth-view').checked;flush({committed:auto&&!finished})};
function cityView(delta){cityFrame=(cityFrame+delta+CITY_FRAMES)%CITY_FRAMES;reset();if(engine)play()}
el('city-left').onclick=()=>cityView(-14);el('city-right').onclick=()=>cityView(14);
el('city-near').onchange=()=>cityView(0);
function nextOrbitFrame(){
  cityFrame=(cityFrame+ORBIT_ANGLE_STEP)%CITY_FRAMES;
  reset({continueAuto:true,keepDisplay:true});orbitStart=performance.now();play(false);
}
el('auto-rotate').onclick=()=>{
  if(auto){stopOrbit();ui();return}
  el('stall').checked=false;auto=true;orbitStart=performance.now();
  if(finished){ui();nextOrbitFrame()}
  else if(playing)ui();
  else play();
};
function rotate(delta){pose=(pose+delta+POSES.length)%POSES.length;reset();if(engine)play();}
el('view-prev').onclick=()=>rotate(-1);el('view-next').onclick=()=>rotate(1);
el('near-first').onchange=()=>{reset();if(engine)play()};
for(const btn of document.querySelectorAll('[data-mode]'))btn.onclick=()=>setMode(btn.dataset.mode);
for(const btn of document.querySelectorAll('[data-tri]'))btn.onclick=()=>{selected=Number(btn.dataset.tri);renderEditor()};
setMode('city');
try{
  const {createEngine}=await import('./engine.mjs');
  engine=await createEngine();reset();
  startupFrame=mode==='city';
  auto=startupFrame&&!reducedMotion.matches&&!el('stall').checked;
  play();
}catch(error){fail(error)}
reducedMotion.addEventListener('change',event=>{if(event.matches&&auto){stopOrbit();ui()}});
