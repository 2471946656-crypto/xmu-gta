import plan from './furong.json'
import type { Pad } from './landform'

// A stepped outline follows the oblique dormitories without reaching the
// centreline of Qunxian North Road or the approaches to the west bridge.
export function furongPads(grade:(x:number,z:number)=>number):Pad[]{
 const height=grade(351,-399)
 return [
  {id:'lin',bounds:[102,213,-412,-355],height:grade(206,-404),transition:16,roadBlend:3},
  {id:'furong-1a',bounds:[307,328,-392,-359],height,transition:8},
  {id:'furong-1b',bounds:[328,344,-409,-336],height,transition:7},
  {id:'furong-2',bounds:[344,361,-420,-336],height,transition:7},
  // Recess the outline opposite the southern arcade of building 4.
  {id:'furong-3',bounds:[361,388,-495,-427],height,transition:9},
  {id:'furong-link',bounds:[361,379,-427,-393],height,transition:9},
  {id:'furong-2b',bounds:[361,388,-393,-351],height,transition:9},
 ]
}

// Rotated buildings and gallery posts use their own local axes. Expanding
// an axis-aligned box would close the entire path between buildings 1 and 2.
const boxes=plan.walls.map(([x,y,w,d,a,h])=>({
 x,y,w:w/2,d:d/2,c:Math.cos(a),s:Math.sin(a),h,
}))
const regions=new Map<number,typeof boxes>()
for(const q of boxes){
 const reach=Math.abs(q.c)*q.w+Math.abs(q.s)*q.d
 for(let i=Math.floor((q.x-reach)/8);i<=Math.floor((q.x+reach)/8);i++){
  if(!regions.has(i))regions.set(i,[])
  regions.get(i)!.push(q)
 }
}
let active=0
export function reserveFurong(){
 active++
 return ()=>{active--}
}
export function furongBlocked(x:number,z:number,r:number,above=0,restore=false){
 if((!active&&!restore)||x<100-r||x>390+r||z> -335+r||z< -496-r)return false
 for(let i=Math.floor((x-r)/8);i<=Math.floor((x+r)/8);i++){
  const list=regions.get(i)
  if(!list)continue
  for(const q of list){
   if(above>q.h)continue
   const u=x-q.x,v=-z-q.y
   const dx=Math.max(0,Math.abs(q.c*u+q.s*v)-q.w)
   const dy=Math.max(0,Math.abs(q.c*v-q.s*u)-q.d)
   if(dx*dx+dy*dy<r*r)return true
  }
 }
 return false
}

// The two ramps meet the path 1.1 m in front of the sign. Share the
// centreline between the terrain mask and the close-range granite joints.
export const stopWalk = [
 [241,-351],[259.813,-359.166],[272.981,-369.598],[286,-377]
]
const walkway = stopWalk.slice(1).map(([x,z],i)=>{
 const [a,b]=stopWalk[i]
 return `{
   vec2 start=ground-vec2(${a.toFixed(3)},${b.toFixed(3)});
   vec2 run=vec2(${(x-a).toFixed(3)},${(z-b).toFixed(3)});
   vec2 d=start-run*clamp(dot(start,run)/dot(run,run),0.,1.);
   dist2=min(dist2,dot(d,d));
  }`
}).join('\n')

// Paint the approach paths directly on the terrain, outside the raised
// stone plaza. The bus pull-off tapers at both ends along the road tangent.
export function drawFurongPaths(c:CanvasRenderingContext2D){
 c.strokeStyle='#0000ef'
 c.lineWidth=4
 for(const route of [
  [[146,-325],[146,-357]],[[181,-334],[181,-357]],
  [[224,-342],...stopWalk,[287,-378],[305,-396],[318,-411],[332,-431],[340,-450],[350,-481]],
  [[286,-377],[302,-361],[319,-348],[339,-332]],
  [[319,-348],[338,-368],[354,-386],[376,-412]],
  [[304,-395],[319,-409],[337,-427],[356,-449],[364,-487]],
  [[337,-445],[355,-438],[376,-416]],
 ]){
  c.beginPath()
  for(const [x,z] of route)c.lineTo(x,z)
  c.stroke()
 }
 c.fillStyle='#ff0000'
 c.beginPath()
 for(const [x,z] of [[246,-359],[252,-359],[257.33,-359.72],
  [273.01,-372.14],[277,-377],[280,-385]])
  c.lineTo(x,z)
 c.fill()
}

// The 4096 px campus mask has one texel per 56 cm. Evaluate the 16 cm
// stripe and hatch edges directly on the terrain to avoid blurry glyphs
// or a second, coplanar road surface. Mirror along the stop centreline.
export const stopMarkings=`
 vec2 bayDelta=ground-vec2(267.08,-363.52);
 vec2 bayFade=fwidth(ground);
 if(dot(bayDelta,bayDelta)<1156.){
  float dist2=16.;
  ${walkway}
  float d=sqrt(dist2);
  vec2 tile=vec2(dot(bayDelta,vec2(-.78382167,.62098599)),
                 dot(bayDelta,vec2(.62098599,.78382167))+.11);
  vec2 grout=abs(fract(tile/vec2(.84,.595)+.5)-.5)*vec2(.84,.595);
  float aa=clamp(length(bayFade)*.62,.002,.32);
  float line=1.-smoothstep(.006,.006+aa,min(grout.x,grout.y));
  float rim=1.-smoothstep(.064,.064+aa,abs(d-1.82));
  vec3 slab=mix(vec3(.46,.417,.35),vec3(.24,.19,.15),rim);
  slab*=(.82+.58*tar.r)*(1.-.52*line*(1.-smoothstep(.025,.18,aa)));
  float extent=1.-smoothstep(21.,28.,length(bayDelta));
  float cover=1.-smoothstep(1.97-aa,1.97+aa,d);
  diffuseColor.rgb=mix(diffuseColor.rgb,slab,extent*cover*(1.-path.r));
 }
 if(dot(bayDelta,bayDelta)<225.){
  vec2 uvBay=vec2(abs(dot(bayDelta,vec2(-.78382167,.62098599))),
                   dot(bayDelta,vec2(-.62098599,-.78382167)));
  vec2 bend=uvBay-vec2(8.4,3.74);
  vec2 taper=vec2(4.,2.08);
  float edge=length(bend-taper*clamp(dot(bend,taper)/dot(taper,taper),0.,1.));
  float band=min(edge,length(vec2(max(bend.x,0.),bend.y)));
  vec2 slash=vec2(-.90,.87);
  for(int i=0;i<3;i++){
   vec2 d=uvBay-vec2(7.6,4.52)-vec2(1.5,.72)*float(i);
   band=min(band,length(d-slash*clamp(dot(d,slash)/dot(slash,slash),0.,1.)));
  }
  float aa=clamp(max(bayFade.x,bayFade.y)*.65,.002,.25);
  float paint=(1.-smoothstep(.08-aa,.08+aa,band))*(1.-smoothstep(.12,.28,aa));
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.91,.61,.14)*(.75+tar.r),paint*.92);
 }
`
