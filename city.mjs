// Host-side scene geometry and vertex attributes. No pixels, coverage, or depth decisions here.
export const CITY_FRAMES=168;
const polygons=[], F=CITY_FRAMES, TAU=2*Math.PI;
const clamp=n=>Math.max(0,Math.min(255,Math.round(n)));
const color=(hex,f=1)=>[16,8,0].map(k=>clamp(((hex>>k)&255)*f));
const shade=(h,f)=>color(h,f);
const quad=(a,b,c,d,col)=>polygons.push([[a,b,c],col],[[a,c,d],col]);
function top(x0,x1,z0,z1,y,c){quad([x0,y,z0],[x0,y,z1],[x1,y,z1],[x1,y,z0],c);}
function faceZ(x0,x1,y0,y1,z,c){quad([x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z],c);}
function faceX(z0,z1,y0,y1,x,c){quad([x,y0,z0],[x,y0,z1],[x,y1,z1],[x,y1,z0],c);}
function box(x0,x1,y0,y1,z0,z1,c,side=.57){
  top(x0,x1,z0,z1,y1,shade(c,1.21));
  faceX(z0,z1,y0,y1,x0,shade(c,side+.11));
  faceX(z0,z1,y0,y1,x1,shade(c,side));
  faceZ(x0,x1,y0,y1,z0,shade(c,.70));
  faceZ(x0,x1,y0,y1,z1,shade(c,.86));
}
box(-1.39,1.39,-.28,-.12,-1.39,1.39,0x244d59);
box(-1.28,1.28,-.12,.02,-1.28,1.28,0x315b63);
top(-1.066,1.066,-1.066,1.066,.025,shade(0x1d303a,1));
const gold=0xe3bc6d;
for(let p of [-.91,0,.91]){
  top(p-.09,p+.09,-1.58,-1.40,-.16,shade(gold,.92));top(p-.09,p+.09,1.40,1.58,-.16,shade(gold,.98));
  top(-1.58,-1.40,p-.09,p+.09,-.16,shade(gold,.75));top(1.40,1.58,p-.09,p+.09,-.16,shade(gold,1));
}
const street=shade(0x64efd6,.83);
top(-1.09,1.09,-.15,-.086,.037,street);
top(-.18,-.118,-1.09,1.09,.039,street);
top(.57,.62,-1.09,1.09,.041,shade(0xc268ec,.68));
top(-1.09,1.09,.58,.63,.043,shade(0xc268ec,.67));
function build(x,z,w,d,h,c,neon){
  const [l,r,n,s]=[x-w/2,x+w/2,z-d/2,z+d/2];
  box(l,r,.026,h,n,s,c);
  const bright=shade(neon,1.15), other=shade(neon,.81);
  const yl=.105+h*.13,yh=h*.75;
  faceZ(l+w*.24,r-w*.25,yl,yh,s+.011,bright);
  faceZ(l+w*.27,r-w*.30,yl,yh,n-.011,other);
  faceX(n+d*.32,s-d*.28,yl,yh,r+.011,bright);
  faceX(n+d*.32,s-d*.28,yl,yh,l-.011,other);
}
const B=[
  [-.83,-.82,.31,.27,.51,0x567083,0x35dccb],
  [-.47,-.73,.25,.34,.96,0x504170,0xdb83f5],
  [.22,-.80,.36,.31,1.24,0x3d6d89,0x69efea],
  [.86,-.83,.28,.30,.46,0x4c4e83,0xd179f4],
  [.21,.21,.48,.43,1.55,0x544985,0xf279db],
  [-.77,.23,.34,.34,.74,0x4f6787,0x70e8ed],
  [.85,.22,.31,.41,1.06,0x675776,0xffa76a],
  [-.83,.87,.30,.29,.43,0x356b80,0x53e8c3],
  [-.43,.91,.28,.25,.65,0x5c4777,0xde94ff],
  [.22,.88,.35,.21,.44,0x485f7c,0x7dc8ff],
];
B.forEach(b=>build(...b));
// Recessed rooftop surfaces and two lit roof landings, all actual triangle inputs.
for(const [i,c] of [[0,0x53d9c2],[3,0xc587ef],[6,0xe8a762],[8,0x7b9cea]]){
 const [x,z,w,d,h]=B[i];
 top(x-w*.30,x+w*.30,z-d*.32,z+d*.32,h+.009,shade(c,.85));
}
box(.144,.264,1.55,1.83,.13,.245,0xb77cd7);
top(.151,.257,.142,.233,1.851,shade(0xe4a2f7,1.12));
if(polygons.length>255)throw new RangeError("Triangle IDs exceed the RTL port");
export const CITY_TRIANGLES=polygons.length;
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
export function cityTriangles(frame=0,nearFirst=true){
 const t=(frame%F)/F*TAU;
 const yaw=t+.66,pitch=.63+.11*Math.cos(t+.35);
 const sp=Math.sin(pitch),cp=Math.cos(pitch),sy=Math.sin(yaw),cy=Math.cos(yaw);
 const aim=[sy*cp,sp,cy*cp], right=[cy,0,-sy], up=[-sy*sp,cp,-cy*sp];
 const project=([x,y,z])=>{const p=[x,y-.38,z];return [32+14.8*dot(p,right),32-14.8*dot(p,up),Math.round(32000-10100*dot(p,aim))];};
 return polygons.map(([coordinates,c],i)=>{
    const v=coordinates.map(project);
    const vertices=v.map(([x,y,z],j)=>{const k=coordinates[j]; const wave=1+.055*Math.sin(1.6*k[0]+k[2]+t);return {x,y,z,r:clamp(c[0]*wave),g:clamp(c[1]*wave),b:clamp(c[2]*wave),a:255};});
    return {id:i+1,vertices,z:v.reduce((n,x)=>n+x[2],0)};
 }).sort((a,b)=>(nearFirst?1:-1)*(a.z-b.z)||a.id-b.id);
}
