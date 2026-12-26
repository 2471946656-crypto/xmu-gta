import * as T from 'three'
import plan from './simingCoast.json'
import {coastWings} from './simingCoastSite'

const f=plan.field
// Same centre, long axis and arc tangencies as the steps. Keeping this on
// the land material avoids a second field surface over the surveyed grid.
const fieldBasis=`
 vec2 pitchDelta=fieldPoint.xz-vec2(${f.x},${f.z}.0);
 vec2 pitch=vec2(dot(pitchDelta,vec2(${Math.cos(f.a)},${-Math.sin(f.a)})),
                 dot(pitchDelta,vec2(${-Math.sin(f.a)},${-Math.cos(f.a)})));
 float trackRadius=length(vec2(max(abs(pitch.x)-${f.straight}.0,0.),pitch.y));
 float footprint=max(.002,max(fwidth(pitch.x),fwidth(pitch.y)));
`
function applyFinish(material:T.Material,key:string,body:string){
 const previous=material.onBeforeCompile.bind(material)
 const cache=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>cache+'-shangxian-'+key
 material.onBeforeCompile=(shader,renderer)=>{
  previous(shader,renderer)
  shader.vertexShader='varying vec3 fieldPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec4 pointOnField=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    pointOnField=instanceMatrix*pointOnField;
   #endif
   fieldPoint=(modelMatrix*pointOnField).xyz;
  `)
  shader.fragmentShader='varying vec3 fieldPoint;\n'+shader.fragmentShader.replace('#include <alphamap_fragment>',`
   #include <alphamap_fragment>
   {
    ${fieldBasis}
    ${body}
   }
  `)
 }
}

export function shangxianField(ground:T.MeshLambertMaterial){
 applyFinish(ground,'grass',`
  float aa=.52*footprint;
  if(trackRadius<39.5){
   float stripe=smoothstep(-.23,.23,sin(pitch.x*.6411));
   vec3 grass=mix(vec3(.154,.328,.067),vec3(.186,.38,.089),stripe);
   vec2 cell=floor(pitch*32.);
   vec3 organic=fract(cell.xyx*vec3(.107,.113,.169));
   organic+=dot(organic,organic.yzx+21.71);
   float grain=fract((organic.x+organic.y)*organic.z)-.5;
   vec2 d=abs(pitch)-vec2(49.,28.);
   float line=abs(max(d.x,d.y));
   line=min(line,max(abs(pitch.x),d.y));
   line=min(line,abs(length(pitch)-8.));
   line=min(line,max(abs(max(37.-abs(pitch.x),abs(pitch.y)-15.)),d.x));
   line=min(line,max(abs(max(43.5-abs(pitch.x),abs(pitch.y)-7.5)),d.x));
   line=min(line,length(pitch)-.15);
   float paint=1.-smoothstep(.078-aa,.078+aa,line);
   vec3 track=vec3(.448,.107,.058);
   float lane=abs(fract((trackRadius-30.)/1.17+.5)-.5)*1.17;
   float marking=1.-smoothstep(.056-aa,.056+aa,lane);
   marking*=1.-smoothstep(37.28,37.5,trackRadius);
   vec3 white=vec3(.86,.83,.7);
   vec3 surf=mix(mix(grass,white,paint),mix(track,white,marking),smoothstep(30.-aa,30.+aa,trackRadius));
   surf*=1.+grain*.34*(1.-smoothstep(.04,.19,footprint))+.023*sin(pitch.y*1.72+pitch.x*.53);
   diffuseColor.rgb=mix(diffuseColor.rgb,surf,1.-smoothstep(37.94,38.19,trackRadius));
  }
 `)
}

export function standStone(m:T.MeshStandardMaterial){
 applyFinish(m,'stone',`
  if(pitch.y>-.2 && trackRadius>39.25 && trackRadius<58.8){
   float h=(fieldPoint.y-${f.h})/.35;
   float seam=abs(fract(h+.5)-.5);
   float reveal=smoothstep(0.,.21,seam);
   float face=abs(normalize(cross(dFdx(fieldPoint),dFdy(fieldPoint))).y);
   vec3 tint=mix(vec3(.54,.49,.44),vec3(.81,.78,.74),reveal);
   float aisle=1.-step(2.35,abs(fract(pitch.x/23.5+.5)-.5)*23.5);
   diffuseColor.rgb*=mix(tint,vec3(1.08,1.03,.98),face);
   diffuseColor.rgb*=mix(vec3(1.),vec3(1.16,1.06,.85),aisle*step(abs(pitch.x),47.));
  }
 `)
}

// Pendant brackets, architrave strips and cut-stone dentils beneath the
// central eaves. All ornaments stay on top of the existing portico.
export function porticoTrim(root:T.Group){
 const w=coastWings.find(o=>o.label==='Jiannan')!
 const parts:{matrix:T.Matrix4,color:T.Color}[]=[]
 const member=(u:number,d:number,h:number,l:number,t:number,k:number,color:number)=>{
  const z=w.D/2+d
  const matrix=new T.Matrix4().makeRotationY(w.a).scale(new T.Vector3(l,t,k))
  matrix.setPosition(w.x+w.c*u+w.s*z,w.h+h,w.z-w.s*u+w.c*z)
  parts.push({matrix,color:new T.Color(color)})
 }
 for(const h of [8.32,16.47,16.82])member(0,h>12?3.85:4.62,h,23.8,.13,.16,0x82402c)
 for(let j=-24;j<=24;j++){
  member(.48*j,3.69,16.31,.18,.29,.61,0xb68358)
  if(j%4===0)member(.48*j,3.39,16.08,.39,.19,.68,0x774331)
 }
 for(let j=0;j<6;j++)for(const h of [1.09,7.06]){
  const x=(j-2.5)*4.21
  member(x,3.25,h,1.27,.068,1.27,0xb5a38b)
 }
 const trim=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.71}),parts.length)
 parts.forEach(({matrix,color},i)=>{trim.setMatrixAt(i,matrix);trim.setColorAt(i,color)})
 trim.name='Jiannan_Cornice'
 trim.receiveShadow=true
 root.add(trim)
}
