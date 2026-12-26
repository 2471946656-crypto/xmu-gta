import * as T from 'three'
import plan from './simingCore.json'
import {coreWings} from './simingCoreSite'

const hall=coreWings.find(o=>o.label==='Qunxian')!
const local=`
 vec2 qOffset=qxWorld.xz-vec2(${hall.x},${hall.z});
 vec2 court=vec2(dot(qOffset,vec2(${hall.c},${-hall.s})),dot(qOffset,vec2(${hall.s},${hall.c})));
`
function install(m:T.Material,key:string,body:string){
 const earlier=m.onBeforeCompile.bind(m)
 const cache=m.customProgramCacheKey()
 m.customProgramCacheKey=()=>cache+'-qunxian-'+key
 m.onBeforeCompile=(shader,renderer)=>{
  earlier(shader,renderer)
  shader.vertexShader='varying vec3 qxWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vec4 qxVertex=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    qxVertex=instanceMatrix*qxVertex;
   #endif
   qxWorld=(modelMatrix*qxVertex).xyz;
  `)
  shader.fragmentShader='varying vec3 qxWorld;\n'+shader.fragmentShader.replace('#include <alphamap_fragment>',`
   #include <alphamap_fragment>
   { ${local} ${body} }
  `)
 }
}

// The plaza and path meet the same triangles as the old hall pad. Leave
// carriageways alone, including the dashed markings south of the statue.
export function qunxianCourt(material:T.MeshLambertMaterial){
 install(material,'square',`
  vec2 radial=qxWorld.xz-vec2(${plan.statue[0]},${plan.statue[1]});
  float r=length(radial);
  float apron=max(abs(court.x)-37.9,abs(court.y-11.6)-4.95);
  float path=max(abs(court.x)-3.62,abs(court.y-20.6)-10.3);
  float edge=min(min(apron,path),r-10.);
  float aa=max(.008,length(fwidth(court))*.52);
  vec2 tile=court*vec2(1.25,2.);
  tile.x+=mod(floor(tile.y),2.)*.5;
  vec2 joint=abs(fract(tile)-.5)/vec2(1.25,2.);
  float mortar=1.-smoothstep(.008-aa,.008+aa,min(joint.x,joint.y));
  if(edge<aa && paving.r>.45){
   vec2 seed=floor(tile);
   float speckle=fract(52.982*fract(dot(seed,vec2(.06711,.005837))));
   vec3 granite=mix(vec3(.49,.414,.317),vec3(.634,.564,.474),speckle);
   granite*=1.-.32*mortar*(1.-smoothstep(.028,.21,aa));
   float ring=min(abs(edge+.52)-.19,abs(r-7.46)-.095);
   float weave=abs(sin(16.*atan(radial.x,radial.y)))-.09;
   ring=min(ring,max(abs(r-8.36)-.77,weave));
   ring=min(ring,max(abs(abs(court.x)-2.82)-.085,max(14.6-court.y,court.y-21.2)));
   granite=mix(granite,vec3(.133,.11,.091),1.-smoothstep(-aa,aa,ring));
   granite*=.67+.33*smoothstep(8.3,10.66,court.y);
   diffuseColor.rgb=mix(diffuseColor.rgb,granite,1.-smoothstep(-aa,aa,edge));
  }
 `)
}

export function qunxianStone(m:T.MeshStandardMaterial){
 if(m.name==='SimingCeladon'||m.name==='CampusTiles'){
  install(m,'tile',`
   vec2 tile=court;
   if(qxWorld.y>18.&&qxWorld.z>338.)tile=vec2(dot(qxWorld.xz,vec2(.9139,.4059)),dot(qxWorld.xz,vec2(-.4059,.9139)));
   float crest=.5+.5*cos(tile.x*23.27);
   float lip=fract(tile.y*2.7);
   float row=smoothstep(.0,.14,lip)*(1.-smoothstep(.88,1.,lip));
   float far=smoothstep(.055,.265,length(fwidth(tile)));
   diffuseColor.rgb*=mix(.55+.39*crest+.22*row,.86,far);
  `)
 }else if(m.name==='CampusPearl'||m.name==='CampusPale'){
  install(m,'stone',`
   float z=qxWorld.y-${hall.h};
   vec2 joint=vec2(court.x*1.1,z*2.15);
   joint.x+=.5*mod(floor(joint.y),2.);
   vec2 cut=abs(fract(joint)-.5);
   float aa=max(.01,length(fwidth(joint))*.5);
   float line=1.-smoothstep(.006-aa,.016+aa,min(cut.x,cut.y));
   diffuseColor.rgb*=1.-.24*line*(1.-smoothstep(.08,.29,aa));
   if(abs(court.x)<38.&&abs(court.y)<10.&&z<10.){
    float under=1.-smoothstep(.15,1.,abs(z-9.22));
    float arch=1.-smoothstep(.0,.52,abs(z-4.45));
    diffuseColor.rgb*=1.-.36*under-.18*arch;
   }
  `)
 }
}

export function qunxianTrim(root:T.Group){
 // Three bands beneath the soffit, gold relief panels on the keystones
 // and the paired brackets. Keep the centre plaque clear.
 const trim:{m:T.Matrix4,c:T.Color}[]=[]
 const piece=(x:number,d:number,h:number,l:number,t:number,k:number,color:number)=>{
  const z=hall.D*.5+d
  const m=new T.Matrix4().makeRotationY(hall.a).scale(new T.Vector3(l,t,k))
  m.setPosition(hall.x+x*hall.c+z*hall.s,hall.h+h,hall.z-x*hall.s+z*hall.c)
  trim.push({m,c:new T.Color(color)})
 }
 for(const z of [4.98,8.89,9.22])piece(0,1,z,hall.L,.093,.18,z===8.89?0xa9774c:0x763523)
 for(let j=-7;j<=7;j++){
  const x=j*5
  if(j!==0)piece(x,1.04,4.26,.28,.27,.12,0xb9874b)
  for(const side of [-1,1]){
   piece(x+side*2.1,.72,8.92,.32,.48,.61,0x88442e)
   piece(x+side*2.1,.54,8.6,.21,.21,.47,0xb88b5a)
   piece(x+side*1.7,.32,5.73,.59,.13,.44,0x855137)
   for(let k=0;k<4;k++)piece(x+side*(.23+k*.5),.98,9.05,.19,.29,.63,0xbc8c5a)
  }
 }
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.73}),trim.length)
 trim.forEach(({m,c},i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
 mesh.name='Qunxian_CarvedBrackets'
 mesh.receiveShadow=true
 root.add(mesh)
}
