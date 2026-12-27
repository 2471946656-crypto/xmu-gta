import * as T from 'three'
import {prepare,wetness,darkness,texture,glow} from './engine'
import {land} from './xiangan'

// Local u follows the sign, v points away from the traffic lane.
// Sample at each stone joint so both end ramps share the road's grade.
const originX=267.08,originZ=-363.52
const c=Math.cos(Math.PI+.67),s=Math.sin(Math.PI+.67)
const half=8.4,front=-3.3,back=1.08,step=.84,n=20
function point(u:number,v:number){
 return [originX+c*u-s*v,originZ-s*u-c*v] as const
}
const grades=Array.from({length:n+1},(_,j)=>{
 const u=j*step-half
 const ramp=Math.min(j,n-j,3)/3
 return land.height(...point(u,0))+.028+.104*ramp
})
export const stopBase=grades[n/2]
function top(u:number,v:number){
 const p=Math.min(n,Math.max(0,(u+half)/step)),j=Math.min(n-1,Math.floor(p))
 return grades[j]+(grades[j+1]-grades[j])*(p-j)+.01*v
}
export function boardingLevel(x:number,z:number){
 if(Math.abs(x-originX)>10||Math.abs(z-originZ)>10)return
 const u=c*(x-originX)-s*(z-originZ),v=-s*(x-originX)-c*(z-originZ)
 if(Math.abs(u)<=half&&v>=front&&v<=back)return top(u,v)
}

// The reverse side faces the campus. Mount enamel graphics on both
// existing rear panels, keeping the timetable on the traffic side.
function rearGuide(parent:T.Mesh){
 const map=texture(768,768,c=>{
  c.fillStyle='#123f4c'
  c.fillRect(0,0,768,768)
  c.textAlign='center'
  c.textBaseline='middle'
  const line=(label:string,y:number,size:number,colour:string)=>{
   c.fillStyle=colour
   c.font='bold '+size+'px "PingFang SC","Noto Sans CJK SC",sans-serif'
   c.fillText(label,384,y,700)
  }
  line('一期学生公寓站',105,82,'#fff3d5')
  c.fillStyle='#f4ecd7'
  c.fillRect(12,226,744,529)
  line('群贤北路',340,78,'#164650')
  line('QUNXIAN NORTH ROAD',426,32,'#39646b')
  c.fillStyle='#cc9045'
  c.fillRect(86,486,596,7)
  line('校园接驳',587,65,'#164650')
  line('候车区在站牌另一侧',681,38,'#484e47')
 })
 const enamel=new T.MeshStandardMaterial({map,emissiveMap:map,roughness:.45})
 glow(enamel,0xffedce,.92)
 enamel.addEventListener('dispose',()=>map.dispose())
 const geometry=new T.BufferGeometry()
 const xyz:number[]=[],uv:number[]=[],index:number[]=[]
 for(const [w,h,y,v,t,b] of [[2.35,.61,2.34,.085,0,212],[1.87,1.38,1.22,.071,216,768]]){
  const i=xyz.length/3
  for(const [u,k] of [[0,0],[1,0],[1,1],[0,1]]){
   const [x,z]=point((.5-u)*w,v)
   xyz.push(x,stopBase+y+(k-.5)*h,z)
   uv.push(u,1-(k?t:b)/768)
  }
  index.push(i,i+1,i+2,i,i+2,i+3)
 }
 geometry.setIndex(index)
 geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.computeVertexNormals()
 const panel=new T.Mesh(geometry,enamel)
 panel.name='Furong rear guide'
 parent.add(panel)
}

// Cut granite slabs, expansion joints, an ochre warning course and a
// closed vertical kerb. A single indexed mesh uses the campus stone maps.
export function boardingPlatform(){
 const pos:number[]=[],uv:number[]=[],colours:number[]=[],index:number[]=[]
 const paint=new T.Color()
 function stone(u:number,v:number,drop=0){
  const [x,z]=point(u,v)
  pos.push(x,top(u,v)-drop,z)
  uv.push(u,v-drop)
  colours.push(paint.r,paint.g,paint.b)
 }
 function face(tone:number){
  paint.setHex(tone)
  const i=pos.length/3
  index.push(i,i+1,i+2,i,i+2,i+3)
 }
 function slab(a:number,b:number,v:number,w:number,tone:number){
  face(tone)
  stone(a,v);stone(b,v);stone(b,w);stone(a,w)
 }
 function edge(a:number,v:number,b:number,w:number,tone:number){
  face(tone)
  stone(a,v);stone(a,v,.26);stone(b,w,.26);stone(b,w)
  const length=Math.hypot(b-a,w-v)
  uv.splice(-8,8,0,0,0,-.26,length,-.26,length,0)
 }
 const granite=[0xd8cdbe,0xd6ccbd,0xd1c8bc,0xe3dace,0xe0d6c7]
 const joint=0x756f68
 const rows=[front,-3.07,-2.8,-2.49,-1.895,-1.3,-.705,-.11,.485,back]
 for(let j=0;j<n;j++){
  const a=j*step-half,b=a+step
  for(let r=0;r<rows.length-1;r++){
   const v=rows[r],w=rows[r+1]
   const colour=r===0?0xf0e8d8:r===2?0xe1b053:granite[(j*3+r*7+j*r)%granite.length]
   // Two drainage grilles replace stone in the kerb course. The dark
   // slots and cast bars share edges rather than overlapping planes.
   if(r===0&&(j===3||j===16)){
    const end=b-.014
    slab(a,a+.05,v,w-.014,colour)
    slab(end-.05,end,v,w-.014,colour)
    slab(a+.05,end-.05,v,v+.028,0x4e5354)
    slab(a+.05,end-.05,w-.042,w-.014,0x4e5354)
    const pitch=(end-a-.1)/14
    for(let k=0;k<14;k++){
     const x=a+.05+k*pitch
     slab(x,x+pitch*.47,v+.028,w-.042,0x20282c)
     slab(x+pitch*.47,x+pitch,v+.028,w-.042,0x737570)
    }
   }else slab(a,b-.014,v,w-.014,colour)
   slab(a,b-.014,w-.014,w,joint)
  }
  slab(b-.014,b,front,back,joint)
  edge(a,front,b-.014,front,0xb0a79c)
  edge(b-.014,front,b,front,joint)
  edge(b,back,a,back,0xb0a79c)
 }
 edge(half,front,half,back,0xb0a79c)
 edge(-half,back,-half,front,0xb0a79c)
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(index)
 geometry.computeVertexNormals()
 const material=new T.MeshStandardMaterial({name:'CampusCut',vertexColors:true,roughness:.84})
 const mesh=new T.Mesh(geometry,material)
 mesh.name='Furong boarding platform'
 prepare(mesh)
 // Retain the packed cut-stone normal and roughness channels. The lamp
 // over the timetable is the centre of the warm pool on the platform.
 const compile=material.onBeforeCompile
 const key=material.customProgramCacheKey()
 material.customProgramCacheKey=()=>key+'-furong-waiting-area'
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer)
  shader.uniforms.bayRain=wetness
  shader.uniforms.bayNight=darkness
  shader.vertexShader='varying vec2 bayPos;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\n bayPos=position.xz;')
  shader.fragmentShader='uniform float bayRain,bayNight; varying vec2 bayPos;\n'+shader.fragmentShader
   .replace('#include <map_fragment>',`
    #include <map_fragment>
    diffuseColor.rgb *= 1.0-0.31*bayRain;
   `).replace('#include <roughnessmap_fragment>',`
    #include <roughnessmap_fragment>
    roughnessFactor *= 1.0-0.62*bayRain;
   `).replace('#include <emissivemap_fragment>',`
    #include <emissivemap_fragment>
    vec2 delta=bayPos-vec2(267.08,-363.52);
    float lamp=max(0.,1.-dot(delta,delta)/18.);
    totalEmissiveRadiance+=diffuseColor.rgb*vec3(.68,.45,.24)*lamp*lamp*bayNight;
   `)
 }
 // A near-only batch follows the crossfall and each stone's own grade.
 const studs=new T.InstancedMesh(new T.CylinderGeometry(.025,.031,.007,7),
  new T.MeshStandardMaterial({color:0xeebe63,roughness:.7}),n*16)
 const up=new T.Vector3(0,1,0),unit=new T.Vector3(1,1,1)
 for(let j=0;j<n;j++){
  const slope=(grades[j+1]-grades[j])/step
  const normal=new T.Vector3(-c*slope+.01*s,1,s*slope+.01*c).normalize()
  const angle=new T.Quaternion().setFromUnitVectors(up,normal)
  for(let k=0;k<16;k++){
   const u=(j+(k%8+.5)/8)*step-half,v=k<8?-2.715:-2.59
   const [x,z]=point(u,v)
   studs.setMatrixAt(j*16+k,new T.Matrix4().compose(new T.Vector3(x,top(u,v)+.002,z),angle,unit))
  }
 }
 studs.name='Furong warning studs'
 studs.receiveShadow=true
 const lod=new T.LOD()
 lod.position.set(originX,stopBase,originZ)
 studs.position.copy(lod.position).negate()
 lod.addLevel(studs,0)
 lod.addLevel(new T.Group(),21,.12)
 mesh.add(lod)
 rearGuide(mesh)
 return mesh
}
