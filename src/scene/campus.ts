import * as T from 'three'
import { world, cam, renderer, loader, prepare, normalSurfaces, glow, texture, sheet, darkness, wetness } from './engine'
import {elevation} from './terrain'
import {addWalkSurface,bounds} from './site'
import {streamDistricts,type District} from './stream'
import westPads from './informatics-west.json'

Object.assign(normalSurfaces, {
 CampusPearl: ['campus-granite', 4.16, 3.57, .62],
 CampusRed: ['campus-brick', 1.91, 1.49, .5],
 CampusTiles: ['campus-roof', 2.16, 2.33, 1.03],
 CampusCut: ['cut', 1.63, 1.63, .36],
 CampusPale: ['cut', 2.86, 2.86, .17],
 CampusPiers: ['masonry', 3.5, 3.5, .35],
 IW_Paving: ['sidewalk', 3.6, 3.6, .42],
 IW_Grass: ['grass', 3.8, 3.8, .45],
 IW_Hedge: ['grass', 1.4, 1.4, .32],
 IW_Leaf: ['grass', 1.4, 1.4, .32],
})

// Independent, view-dependent interiors behind the opaque glass. Local UVs span a
// single opening. The linear red component selects a room and a blind position.
function glazing(m:T.MeshStandardMaterial) {
 const sky={value:world.environment},twist={value:0}
 const canopy=sheet('campus-canopy',1,1,false,false)
 canopy.wrapT=T.ClampToEdgeWrapping
 m.onBeforeRender=()=>{
  sky.value=world.environment
  twist.value=world.environmentRotation.y/(Math.PI*2)
 }
 m.envMapIntensity=.97
 m.metalness=.43
 m.roughness=.15
 m.onBeforeCompile=s=>{
  s.uniforms.skyCampus=sky
  s.uniforms.spinCampus=twist
  s.uniforms.canopy={value:canopy}
  s.uniforms.nightRoom=darkness
  s.uniforms.rainOnPane=wetness
  s.vertexShader='varying vec2 paneUV; varying vec3 eye, paneN;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    paneUV=vec2(uv.x,1.-uv.y);
    eye=(modelMatrix*vec4(transformed,1.)).xyz-cameraPosition;
    paneN=normalize(mat3(modelMatrix)*normal);
  `)
  s.fragmentShader='varying vec2 paneUV; varying vec3 eye, paneN;uniform float nightRoom,rainOnPane,spinCampus;uniform sampler2D skyCampus,canopy;\n'+s.fragmentShader
   .replace('#include <color_fragment>',`
    vec3 ray=normalize(eye);
    vec3 tangentRoom=vec3(paneN.z,0.,-paneN.x);
    vec3 localRay=vec3(dot(ray,tangentRoom)*.72,ray.y,max(.01,-dot(ray,paneN)));
    vec3 roomPos=vec3(clamp(paneUV,.001,.999),0.);
    vec3 hit=(step(vec3(0.),localRay)-roomPos)/(localRay+vec3(.000001));
    float t=min(min(hit.x,hit.y),hit.z);
    vec3 p=clamp(roomPos+localRay*t,0.,1.);
    float seed=.5;
    #ifdef USE_COLOR
     seed=vColor.r;
    #endif
    float index=fract(seed*76.724);
    float blind=step(1.-index*index*.826,paneUV.y);
    float filterFade=1.-smoothstep(.007,.041,fwidth(paneUV.y));
    float slats=.77+.18*filterFade*sin(paneUV.y*281.22);
    float roof=step(.996,p.y);
    float printWall=step(.992,p.z)*step(.31,p.y)*step(p.y,.81)*step(.49,p.x)*step(p.x,.81);
    vec2 tube=abs(fract(p.xz*vec2(2.,3.))-.5);
    float strip=roof*(1.-smoothstep(.215,.265,tube.x))*(1.-smoothstep(.046,.115,tube.y));
    float cornerShade=.64+.36*smoothstep(.02,.27,min(min(p.z,p.y+.1),min(1.-p.x,p.x)+.1));
    float inner=cornerShade*mix(.4,.76,p.y)*(.63+.52*seed);
    float sunBlind=mix(inner,slats*1.36,blind);
    diffuseColor.rgb*=sunBlind*(1.-.22*rainOnPane);
    // A camera-relative sky and two depths of roadside foliage in the reflection.
    // The panorama follows the same yaw as the background in engine.light.
    vec3 bounce=reflect(ray,paneN);
    vec3 surfaceAt=cameraPosition+eye;
    float row=dot(bounce,paneN);
    vec3 prospect=surfaceAt+bounce*(14.0/max(.13,row));
    vec2 planter=vec2(dot(prospect,tangentRoom)/47.,prospect.y/16.);
    vec3 leaves=texture2D(canopy,planter).rgb;
    float reflectionAngle=atan(bounce.z,bounce.x)*.15915494+.5+spinCampus;
    float reflectionH=asin(clamp(bounce.y,-1.,1.))*.31830988+.5;
    vec3 skytone=texture2D(skyCampus,vec2(reflectionAngle,reflectionH)).rgb;
    vec3 canopyTint=vec3(.025,.036,.041)+vec3(.027,.092,.052)*leaves.g;
    vec3 floorTint=vec3(.143,.142,.129)*(.7+.21*cos(prospect.x*.5));
    vec3 mirror0=mix(skytone,canopyTint,leaves.b);
    vec3 reflected=mix(floorTint,mirror0,smoothstep(-1.,1.5,prospect.y));
    float energy=.113+.157*pow(1.-clamp(row,.0,1.),2.);
    float FresnelFloor=smoothstep(-.1,.72,bounce.y)*.051;
    float foil=1.-.14*step(.5,fract(4.*paneUV.x));
    totalEmissiveRadiance+=reflected*(energy+FresnelFloor)*foil*(1.-.96*nightRoom);
    totalEmissiveRadiance+=vec3(.026,.032,.036)*filterFade*sunBlind*(1.-nightRoom);
    float lit=nightRoom*step(.66,fract(seed*25.64));
    float indirect=inner*(1.-.45*printWall)+.86*strip;
    vec3 bulb=mix(vec3(.77,.85,1.),vec3(1.,.672,.334),seed);
    totalEmissiveRadiance+=lit*bulb*mix(indirect,slats*.21,blind)*1.53;
   `)
 }
 m.customProgramCacheKey=()=> 'Xiangan-glazing-v3'
}


type Plot = {pad:[number,number], bounds:[number,number,number,number]}
// Plan coordinates match Blender at grade +0.14. Each plot moves rigidly with
// its own terrain sample. This avoids skewing roof ridges across a sloping drive.
export const campusParcels:Record<string,Plot>={
 E05:{pad:[-43,-82], bounds:[-55,-33,-139,-36]},
 E05R:{pad:[-43,-82],bounds:[-79,-59,-139,-104]},
 E04:{pad:[-43,-82], bounds:[-134,-84,-139,-36]},
 HMC:{pad:[-53,-190],bounds:[-110,-35,-212,-180]},
 HMA:{pad:[-64,-264],bounds:[-55,-35,-310,-238]},
 HMB:{pad:[-64,-264],bounds:[-110,-90,-310,-252]},
 HMS:{pad:[-64,-264],bounds:[-150,-127,-268,-192]},
 OVAL:{pad:[144,-98],bounds:[35,241,-174,-27]},
 STAND:{pad:[144,-98],bounds:[108,166,-53,-27]},
 COURT:{pad:[52,-250],bounds:[24.4,121,-306,-216]},
 TENNIS:{pad:[52,-250],bounds:[155,226,-307,-215]},
}
export const eastSteps=[
 ...[-58.945,-116.055].map(z=>({z,x:-31.28,width:6.32,count:3})),
 ...[-79.52,-87.5,-95.48].map(z=>({z,x:-31.78,width:6.47,count:2}))
].map(p=>({...p,rise:.119,run:.365}))

// E05_North and E05_Court are mirrored about the centre of the building.
// The Blender model places both on a 14 cm pavement above the surveyed pad.
function entranceCollisions(){
 const {bounds:[back,front],pad}=campusParcels.E05
 const mirror=back+front
 const base=elevation(...pad)+.14
 const remove=[addWalkSurface((x,z)=>{
  const u=Math.max(x,mirror-x)
  if(u<front||u>-31)return
  for(const s of eastSteps){
   if(u>s.x||Math.abs(z-s.z)>s.width/2)continue
   const tread=Math.min(s.count,1+Math.floor((s.x-u)/s.run))
   return base+s.rise*tread
  }
 })]
 // Keep projecting piers solid, but recess the blocker at entrances so even
 // the shorter two-step doors can be approached with a 43 cm player radius.
 let start=-139.36
 for(const s of [...eastSteps].sort((a,b)=>a.z-b.z)){
  const left=s.z-s.width/2,right=s.z+s.width/2
  remove.push(bounds(-55.41,-32.65,start,left),bounds(back,front,left,right))
  for(const z of [left,right]){
   remove.push(bounds(front,s.x+.045,z-.174,z+.174),
               bounds(mirror-s.x-.045,back,z-.174,z+.174))
  }
  start=right
 }
 remove.push(bounds(-55.41,-32.65,start,-35.64))
 return ()=>remove.forEach(fn=>fn())
}

let signs:T.Texture
function signage(){
 if(signs)return signs
 signs=texture(1024,1024,c=>{
  const fill=(color:string)=>{c.fillStyle=color}
  const write=(s:string,x:number,y:number,size:number)=>{
   c.font='600 '+size+'px "PingFang SC","Noto Sans CJK SC",sans-serif'
   c.textAlign='center'
   c.textBaseline='middle'
   c.fillText(s,x,y)
  }
  fill('#203a4b');c.fillRect(0,0,1024,1024)
  fill('#fff1ce');write('一期运动场',512,121,133)
  fill('#242c2f');c.fillRect(0,256,1024,256)
  fill('#f8d99c');write('和 木 楼',512,384,138)
  const wood=c.createLinearGradient(0,510,0,762)
  wood.addColorStop(0,'#38261f');wood.addColorStop(.42,'#714b34');wood.addColorStop(1,'#493022')
  c.fillStyle=wood;c.fillRect(0,512,1024,256)
  c.strokeStyle='#e1b36c';c.lineWidth=5;c.strokeRect(17,530,989,220)
  fill('#fbd899')
  Array.from('嘉庚创新实验室').forEach((letter,i)=>{
   c.save();c.translate(112+i*133,640);c.rotate(-Math.PI*.5)
   write(letter,0,0,104);c.restore()
  })
  fill('#164662');c.fillRect(0,768,1024,256)
  c.strokeStyle='#e6e5db';c.lineWidth=4;c.strokeRect(12,780,1000,232)
  fill('#fffbe9');write('5',160,900,169)
  c.fillRect(267,806,4,174)
  write('能源材料大楼',640,871,94)
  write('ENERGY  &  MATERIALS',640,960,37)
 })
 signs.flipY=false
 return signs
}
function perforated(m:T.MeshStandardMaterial){
 m.onBeforeCompile=s=>{
  s.vertexShader='varying vec2 grill;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   grill=uv*29.;
  `)
  s.fragmentShader='varying vec2 grill;\n'+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float aperture=smoothstep(.28,.38,length(fract(grill)-.5));
   float visibility=1.-smoothstep(.23,1.07,length(fwidth(grill)));
   diffuseColor.rgb*=mix(.76,mix(.08,1.,aperture),visibility);
  `)
 }
 m.customProgramCacheKey=()=> 'Campus-perforated'
}
// An inaccessible rear arcade should not cost 15k triangles whenever the
// camera stands directly opposite the main frontage. This test only removes
// facades fully behind an opaque wall and leaves the roof silhouette intact.
class Frontage extends T.LOD{
 constructor(readonly parts:T.Object3D[]){
  super()
  this.name='Jingxian sight lines'
 }
 override update(camera:T.Camera){
  const {x,y,z}=camera.position
  for(const node of this.parts){
   const name=node.name.replace(/^Detail_/,'')
   let visible=true
   if(name==='E05_Court')visible=x<-52||y>17
   if(name==='E05_East')visible=z>-38.5||y>17
   if(name==='E05_West')visible=z<-136.5||y>17
   if(name.startsWith('E04_')||name.startsWith('E05R_')||name==='E05_Bridge')
    visible=x< -32||y>17||z> -36.8||z< -138.2
   if(name==='HMC_South') visible=x< -105||y>13
   node.visible=visible
  }
 }
}
function prepareDistrict(d:CampusDistrict,scene:T.Group,ground:typeof elevation) {
 scene.name=d.id
 prepare(scene)
 const seen=new Set<T.Material>()
 scene.traverse(node=>{
  if (!(node instanceof T.Mesh)) return
  const m=node.material as T.MeshStandardMaterial
  if (m.name==='CampusGlass'||m.name==='CampusLamp'||node.parent?.name.startsWith('Detail_')) node.castShadow=false
  if (seen.has(m))return
  seen.add(m)
  if (m.name==='CampusGlass') glazing(m)
  if (m.name==='CampusVent') perforated(m)
  if (m.name==='CampusLamp') glow(m,0xffddaa,2.65)
  if (m.name==='IW_Brass') glow(m,0xffad55,.53)
  if (m.name==='CampusInsignia') m.map=signage()
 })
 if(!d.parcels)return
 const parts:T.Object3D[]=[]
 const plots=new Map<string,T.Group>()
 for(const node of [...scene.children]){
  const detail=node.name.startsWith('Detail_')
  const id=node.name.replace(/^Detail_/,'').split('_')[0]
  const plot=campusParcels[id]
  if(!plot)throw Error('Missing building footprint for '+node.name)
  let root=plots.get(id)
  if(!root){
   root=new T.Group()
   plots.set(id,root)
   root.name='Jingxian_'+id
   root.position.y=ground(...plot.pad)
   scene.add(root)
  }
  root.add(node)
  if(detail){
   const lod=new T.LOD()
   lod.name=node.name+'_LOD'
   lod.position.copy(node.position)
   root.add(lod)
   parts.push(lod)
   node.position.set(0,0,0)
   lod.addLevel(node,0)
   lod.addLevel(new T.Group(),node.name.includes('North')||node.name.includes('Crest')?87:56,.12)
  } else parts.push(node)
 }
 scene.add(new Frontage(parts))
 // Visibility runs before child projection during Three's recursive scene walk.
 scene.children.unshift(scene.children.pop()!)
 scene.updateMatrixWorld(true)
}
// New world-space GLBs need only a URL and streaming bounds. The existing
// architecture exports also have per-building pads and authored facade LODs.
type CampusDistrict=District & {parcels?:boolean}

// InformaticsWest.glb carries the same rectangles used to build each tread,
// ramp and wall. Blender local +Y points inward and west maps to -Z.
function westCollisions(){
 const remove:(()=>void)[]=[]
 const floors:((x:number,z:number)=>number|undefined)[]=[]
 const district=world.getObjectByName('informatics-west')!
 district.traverse(node=>{
  const {iwWalls,iwFloors}=node.userData
  if(!iwWalls)return
  for(let i=0;i<iwFloors.length;i+=7){
   const [x,z,w,d,a,h,slope]=iwFloors.slice(i,i+7)
   const c=Math.cos(a),s=Math.sin(a)
   floors.push((X,Z)=>{
    const u=c*(X-x)-s*(Z-z),v=-s*(X-x)-c*(Z-z)
    if(Math.abs(u)<=w/2+.0001&&Math.abs(v)<=d/2+.0001)return h+v*slope
   })
  }
  for(let i=0;i<iwWalls.length;i+=6){
   const [x,z,w,d,a,h]=iwWalls.slice(i,i+6)
   const c=Math.cos(a),s=Math.sin(a)
   const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
    [x+(u*w*c-v*d*s)/2,z-(u*w*s+v*d*c)/2])
   // site.bounds is axis-aligned. Slice the rotated polygon into narrow
   // strips so a courtyard or a passage underneath a canopy stays open.
   const start=Math.min(...corners.map(p=>p[1])),end=Math.max(...corners.map(p=>p[1]))
   for(let lo=start;lo<end;lo+=.25){
    const hi=Math.min(lo+.25,end),xs:number[]=[]
    corners.forEach(([u,v],j)=>{
     const [r,t]=corners[(j+1)%4]
     if(v>=lo&&v<=hi)xs.push(u)
     for(const edge of [lo,hi]){
      const f=(edge-v)/(t-v)
      if(f>0&&f<1)xs.push(u+f*(r-u))
     }
    })
    remove.push(bounds(Math.min(...xs),Math.max(...xs),lo,hi,h,'西门片区'))
   }
  }
 })
 remove.push(addWalkSurface((x,z)=>{
  let top:number|undefined
  for(const surface of floors){
   const y=surface(x,z)
   if(y!==undefined&&(top===undefined||y>top))top=y
  }
  return top
 }))
 return ()=>remove.forEach(fn=>fn())
}

export const districts:CampusDistrict[]=[
 {
  id:'informatics-west',url:'/InformaticsWest.glb',
  bounds:westPads.map(p=>p.bounds as [number,number,number,number]),
  loadRadius:195,unloadRadius:245,collisions:westCollisions,
 },
 {
  id:'campus',url:'/Campus.glb',parcels:true,
  bounds:[campusParcels.E05.bounds],loadRadius:145,unloadRadius:185,
  collisions(){
   return entranceCollisions()
  },
 },
 {
  id:'campus-west',url:'/CampusWest.glb',parcels:true,
  bounds:['E04','E05R','HMA','HMB','HMC','HMS'].map(id=>campusParcels[id].bounds),
  loadRadius:105,unloadRadius:145,
  collisions(){
   const remove=[
    ...['E04','E05R','HMB','HMS'].map(id=>bounds(...campusParcels[id].bounds)),
    bounds(-110.5,-33.82,-213.16,-178.84),
    bounds(-55.36,-34.46,-310.54,-237.46),
    bounds(-35,-33.12,-281.92,-275.08),
   ]
   return ()=>remove.forEach(fn=>fn())
  },
 },
]

function release(scene:T.Group){
 scene.removeFromParent()
 const meshes=new Set<T.BufferGeometry>(),materials=new Set<T.Material>()
 scene.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  meshes.add(o.geometry)
  for(const m of Array.isArray(o.material)?o.material:[o.material])materials.add(m)
 })
 // Surface maps and signage are shared by both districts.
 meshes.forEach(g=>g.dispose())
 materials.forEach(m=>m.dispose())
}

// Game and architecture viewer use the same surveyed pads.
export function streamCampus(){
 return streamDistricts(districts,async d=>(await loader.loadAsync(d.url)).scene,
  (_,scene)=>world.add(scene),release,
  async (d,scene)=>{
   prepareDistrict(d,scene,elevation)
   // Compile with the world's lights and fog before the first visible draw.
   await renderer.compileAsync(scene,cam,world)
  })
}

export async function campus(){
 await Promise.all(districts.map(async d=>{
  const {scene}=await loader.loadAsync(d.url)
  prepareDistrict(d,scene,elevation)
  world.add(scene)
 }))
}
