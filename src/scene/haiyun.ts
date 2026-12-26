import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'

import { FacadeDetails } from './facadeDetails'
import { haiyunBuildings } from './haiyunSite'

// Plate bottoms are 3.13 m above the lobby datum, even after meshopt
// changes each node's pivot. Follow those datums on the stepped hillside.
function terraces(root:T.Group){
 const trim=new FacadeDetails(76)
 const paving:number[]=[],uv:number[]=[]
 for(const [i,site] of haiyunBuildings.entries()){
  const plate=root.getObjectByName(site.name+'_Plate'+i)
  if(!plate)continue
  const y=new T.Box3().setFromObject(plate,true).min.y-3.13
  const face=site.depth/2
  // A 3.6 m apron stays on the surveyed flat part of every pad.
  // Local coordinates keep the granite joints aligned with door centres.
  for(const [u,v] of [[-1,0],[1,1],[1,0],[-1,0],[-1,1],[1,1]]){
   const x=u*site.width/2,z=v*3.6
   paving.push(site.x-face-z,y+.012,site.z+x)
   uv.push(x,z)
  }
  trim.section(site.x,y,site.z)
  const box=trim.box.bind(trim)
  // Brushed brass pulls, kick plates, frosted safety bands and a dark
  // return around each door. Keep the central opening free of new posts.
  for(const s of [-1,1]){
   box(s*.148,1.17,face+.31,.046,.78,.065,0xd6a369)
   for(const dy of [-.35,.35])box(s*.148,1.17+dy,face+.226,.05,.05,.17,0x906a42)
   box(s*1.08,.24,face+.219,2.09,.16,.04,0x4c5558)
   box(s*2.27,1.5,face+.15,.12,3,.21,0x25464b)
   box(s*2.28,.24,face+2.16,.54,.48,.54,0x807b72)
   box(s*2.28,2.86,face+2.16,.59,.16,.59,0x526c69)
   box(s*1.188,1.46,face+.225,1.8,.087,.025,0xa0c4be)
  }
  if(!site.bays)continue
  for(let j=0;j<site.n-1;j++){
   const floor=3.87+j*3.2
   for(let k=0;k<site.bays;k++){
    const x=(k+.5-site.bays/2)*3.6
    // Glazed ceramic border follows each pair of chords of the bow front.
    for(let t=-2;t<=2;t++){
     const a=t*.232
     box(x-.38+2.261*Math.sin(a),floor+.974,4.53+2.261*Math.cos(a),.528,.079,.039,0x356d68,0,a)
    }
    // Slim drying rails are fastened to each party wall.
    box(x,floor+2.54,6.19,3.31,.045,.045,0x829297)
    box(x-1.57,floor+2.54,6.19,.23,.128,.16,0x5a6868)
    const seed=(k*17+j*7+i*3)%11
    if(seed>3)continue
    const a=x-.38
    box(a,floor+1.3,6.64,.92,.19,.265,0xab5b39)
    box(a,floor+1.397,6.64,.97,.048,.293,0xd4895d)
    for(let m=-2;m<=2;m++){
     const u=a+m*.159,h=.22+.054*((seed+m+4)%3)
     box(u,floor+1.407+h*.36,6.654,.145,h,.194,[0x417343,0x69863f,0x345d45][(m+seed+2)%3],-.22*m)
     if((m+seed)%2===0)box(u-.03,floor+1.36+h,6.721,.106,.094,.089,seed%2?0xd65777:0xf4bc63,.42)
    }
   }
  }
 }
 trim.finish(root,'Haiyun balcony ceramics and planters')
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(paving,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.computeVertexNormals()
 const stone=new T.MeshStandardMaterial({roughness:.77,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 stone.onBeforeCompile=shader=>{
  shader.vertexShader='varying vec2 apron;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   apron=uv;
  `)
  shader.fragmentShader='varying vec2 apron;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   vec2 p=apron/vec2(.9,.45);
   p.x+=.5*mod(floor(p.y),2.);
   vec2 cell=floor(p);
   float grain=fract(sin(dot(cell,vec2(45.2,17.82)))*217.9);
   vec2 edge=abs(fract(p+.5)-.5)*vec2(.9,.45);
   float aa=clamp(length(fwidth(apron)),.002,.22);
   float joint=1.-smoothstep(.004,.004+aa,min(edge.x,edge.y));
   float rim=abs(apron.y-3.375);
   float border=1.-smoothstep(.194,.194+aa,rim);
   vec3 tile=mix(vec3(.58,.54,.48),vec3(.18,.24,.245),border);
   float shade=mix(.61,1.,smoothstep(0.,.66,apron.y));
   diffuseColor.rgb=tile*shade*(.9+.14*grain)*(1.-joint*.62*(.012/(.012+aa)));
  `)
 }
 const walk=new T.Mesh(g,stone)
 walk.name='Haiyun granite aprons'
 walk.receiveShadow=true
 root.add(walk)
}

function masonry(m:T.MeshStandardMaterial){
 const brick=m.name==='CampusRed'
 const key=brick?'campus-brick':'campus-granite'
 const loader=new T.TextureLoader()
 const surface=(suffix:string)=>{
  const texture=loader.load('/materials/'+key+suffix+'.webp')
  texture.flipY=false
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.repeat.set(1/(brick?1.91:4.16),1/(brick?1.49:3.57))
  texture.anisotropy=4
  return texture
 }
 m.map=surface('')
 m.map.colorSpace=T.SRGBColorSpace
 m.normalMap=surface('-n')
 m.normalScale.set(.42,-.42)
}

export async function loadHaiyun(){
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 return (await loader.loadAsync('/sm/Haiyun.glb')).scene
}

function plaques(){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const c=canvas.getContext('2d')!
 c.font='bold 51px "PingFang SC","Noto Sans CJK SC",sans-serif'
 c.textAlign='center'
 c.textBaseline='middle'
 const names=[...Array.from({length:16},(_,i)=>'海韵 '+(i+1)+' 号楼'),
    '海韵教学楼','海韵实验楼','行政科研楼','海韵图书馆','法学院','艺术学院']
 names.forEach((text,i)=>{
  const x=i%2*512,y=Math.floor(i/2)*1024/12
  c.fillStyle='#f0f0e6'
  c.fillRect(x,y,512,86)
  c.fillStyle='#104a7b'
  c.fillText(text,x+302,y+43)
  c.lineWidth=5
  for(let j=0;j<3;j++){
   c.strokeStyle=['#2c6d9f','#3499b1','#094473'][j]
   c.beginPath()
   for(let k=9;k<143;k++)c.lineTo(x+k,y+29+j*14+8*Math.sin(k/21))
   c.stroke()
  }
 })
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.flipY=false
 return map
}

// Siming owns a different camera, scene, sky and weather clock. Use pane
// coordinates from the GLB and update bindings without loading Xiangan.
export function mountHaiyun(root:T.Group,skies:T.Texture[]){
 const sky={value:skies[0]},night={value:0},rain={value:0}
 const seen=new Set<T.MeshStandardMaterial>()
 const groups=new Map<T.BufferGeometry,T.Mesh[]>()
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  const m=o.material as T.MeshStandardMaterial
  const items=groups.get(o.geometry)
  if(items)items.push(o)
  else groups.set(o.geometry,[o])
  o.receiveShadow=true
  o.castShadow=!['CampusGlass','CampusLamp','HaiyunLetter'].includes(m.name)
  if(seen.has(m))return
  seen.add(m)
  if(m.name==='HaiyunLetter')m.map=m.emissiveMap=plaques()
  if(m.name==='CampusRed'||m.name==='CampusPearl')masonry(m)
  if(m.name==='CampusGlass'){
   m.roughness=.23
   m.metalness=.26
   m.onBeforeCompile=s=>{
    s.uniforms.smSky=sky
    s.uniforms.smNight=night
    s.uniforms.smRain=rain
    s.vertexShader='varying vec2 pane; varying vec3 facing,ray;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      mat4 basis=modelMatrix;
      #ifdef USE_INSTANCING
       basis*=instanceMatrix;
      #endif
      pane=uv;
      facing=normalize(mat3(basis)*normal);
      ray=(basis*vec4(position,1.)).xyz-cameraPosition;
    `)
    s.fragmentShader='uniform sampler2D smSky;uniform float smNight,smRain; varying vec2 pane;varying vec3 facing,ray;\n'+
     s.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec3 eye=normalize(ray),mirrorRay=reflect(eye,facing);
      vec2 coord=vec2(atan(mirrorRay.z,mirrorRay.x)*.159155+.5,asin(clamp(mirrorRay.y,-1.,1.))*.31831+.5);
      vec3 bounce=texture2D(smSky,coord).rgb;
      vec3 p=vec3(clamp(pane,.002,.998),.001);
      vec3 dir=vec3(dot(eye,vec3(facing.z,0.,-facing.x)),eye.y,max(.01,-dot(eye,facing)));
      vec3 dist=(step(vec3(0.),dir)-p)/(dir+.000001);
      p+=min(dist.x,min(dist.y,dist.z))*dir;
      float light=1.-smoothstep(.012,.082,abs(p.x-.48));
      float lamp=light*step(p.y,.008);
      float lit=.7;
      #ifdef USE_COLOR
       lit=step(.61,fract(vColor.r*38.27));
      #endif
      // A separate blind for each pane. Fade narrow slats before they alias.
      float shade=.35;
      #ifdef USE_COLOR
       shade=fract(vColor.r*17.15);
      #endif
      float blind=(1.-smoothstep(shade*.56,shade*.56+.014,pane.y));
      float slats=cos(pane.y*258.)*(1.-smoothstep(.006,.025,fwidth(pane.y)));
      totalEmissiveRadiance+=blind*(.17+.056*slats)*vec3(.7,.81,.77)*(1.-smNight*.92);
      totalEmissiveRadiance+=bounce*(.11+.15*smRain)*(1.-smNight*.89);
      totalEmissiveRadiance+=vec3(1.,.63,.29)*smNight*lit*(.22+.22*(1.-p.y)+lamp);
     `)
   }
  }
 })
 // Read each intact sign before its shared backing boards are batched.
 terraces(root)
 for(const [geometry,items] of groups){
  if(items.length<2)continue
  const m=new T.InstancedMesh(geometry,items[0].material,items.length)
  m.name='Haiyun_'+items[0].name
  m.castShadow=items[0].castShadow
  m.receiveShadow=true
  items.forEach((o,i)=>{m.setMatrixAt(i,o.matrixWorld);o.removeFromParent()})
  root.add(m)
 }
 return (mode:number)=>{
  sky.value=skies[mode]
  rain.value=mode===1?1:0
  night.value=mode===2?1:0
  for(const m of seen){
   if(m.name==='CampusLamp'||m.name==='HaiyunLetter'){
    m.emissive.setHex(0xffd08e)
    m.emissiveIntensity=night.value*(m.name==='CampusLamp'?2.35:1.13)
   }
   if(m.name==='CampusTiles'||m.name==='HaiyunGreen')m.roughness=mode===1?.32:.64
  }
 }
}
