// Geometry and vertex attributes only. Coverage, interpolation and depth are RTL outputs.
export const MESH_TRIANGLES=224;
const TAU=Math.PI*2, MAJOR=16, MINOR=7;
export const POSES=[
  {pitch:.83,yaw:.31}, {pitch:1.16,yaw:.56}, {pitch:.58,yaw:-.59}, {pitch:.13,yaw:.30},
];
export function meshTriangles(pose=0, nearFirst=false) {
  const {pitch,yaw}=POSES[((pose%POSES.length)+POSES.length)%POSES.length];
  const move=([x,y,z])=>{
    const a=y*Math.cos(pitch)-z*Math.sin(pitch), b=y*Math.sin(pitch)+z*Math.cos(pitch);
    return [x*Math.cos(yaw)+b*Math.sin(yaw),a,b*Math.cos(yaw)-x*Math.sin(yaw)];
  };
  const points=Array.from({length:MAJOR},(_,i)=>Array.from({length:MINOR},(_,j)=>{
    const u=TAU*i/MAJOR, v=TAU*(j+.15)/MINOR;
    const rad=.71+.275*Math.cos(v);
    const [x,y,z]=move([rad*Math.cos(u),rad*Math.sin(u),.275*Math.sin(v)]);
    const [nx,ny,nz]=move([Math.cos(v)*Math.cos(u),Math.cos(v)*Math.sin(u),Math.sin(v)]);
    const diffuse=Math.max(0,-.4*nx+.48*ny-.78*nz);
    const light=.32+.72*diffuse;
    const mix=(1+Math.cos(u-.9))/2;
    const albedo=[56+194*mix,210-67*mix,220-144*mix];
    const shade=k=>Math.round(Math.min(255,albedo[k]*light+9)).toString(16).padStart(2,'0');
    return {x:32+28*x,y:32-28*y,z:Math.round(32000+19500*z),color:'#'+shade(0)+shade(1)+shade(2)};
  }));
  const tris=[];
  const emit=(a,b,c)=>tris.push({id:tris.length+1,vertices:[a,b,c],sortZ:a.z+b.z+c.z});
  for(let i=0;i<MAJOR;i++)for(let j=0;j<MINOR;j++){
    const a=points[i][j],b=points[(i+1)%MAJOR][j];
    const c=points[(i+1)%MAJOR][(j+1)%MINOR],d=points[i][(j+1)%MINOR];
    emit(a,b,c);emit(a,c,d);
  }
  return tris.sort((a,b)=>(nearFirst?1:-1)*(a.sortZ-b.sortZ)||a.id-b.id);
}
export function packTriangle({id,vertices}) {
  return {id,vertices:vertices.map(({x,y,z,color})=>{
    const rgb=Number.parseInt(color.slice(1),16);
    return {x,y,z,r:rgb>>16,g:(rgb>>8)&255,b:rgb&255,a:255};
  })};
}
