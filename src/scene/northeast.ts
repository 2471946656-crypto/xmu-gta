import { FacadeDetails } from './facadeDetails'
import * as T from 'three'
import { glow, texture } from './engine'
import { bounds } from './site'
import type { District } from './stream'
import { buildingPads } from './xiangan'
import { inNortheastWall, northeastWalls } from './northeastSite'

const pads=buildingPads.filter(p=>p.id.startsWith('NE_'))
const heights=new Map(pads.map(p=>[p.id.slice(3),p.height]))

function reserve(){
 const release=northeastWalls.map(([l,r,a,b,h])=>bounds(l,r,a,b,h,'东北宿舍区'))
 return ()=>release.forEach(detach=>detach())
}
export const northeastDistrict:District={
 id:'xa-dorms-ne',url:'/XA_DormsNE.glb',
 bounds:pads.map(p=>[...p.bounds]),
 loadRadius:150,unloadRadius:197,reserve,collisions:reserve,
 canRetry:(x,z)=>!inNortheastWall(x,z,.94)
}

// Coarse balconies, gallery decks and the entire roof line remain visible.
// Compact each detail batch only when a section crosses the hysteresis band.
// Keep a conservative fixed bounding sphere for all possible subsets.
class ApartmentTrim extends T.LOD{
 readonly batches:{mesh:T.InstancedMesh,matrices:T.Matrix4[],active:boolean[]}[]=[]
 override update(camera:T.Camera){
  const {x,y,z}=camera.position
  for(const {mesh,matrices,active} of this.batches){
   let changed=false
   for(let i=0;i<matrices.length;i++){
    const m=matrices[i].elements
    const d=(x-m[12])**2+(y-m[13])**2+(z-m[14])**2
    const visible=d<(active[i]?98**2:85**2)
    if(visible!==active[i]){changed=true;active[i]=visible}
   }
   if(changed){
    let count=0
    for(let i=0;i<matrices.length;i++)if(active[i])mesh.setMatrixAt(count++,matrices[i])
    mesh.count=count
    mesh.visible=count!==0
    mesh.instanceMatrix.needsUpdate=true
   }
  }
 }
}

let atlas:T.Texture|undefined
function numbers(){
 if(!atlas)atlas=texture(1024,1024,c=>{
  c.font='bold 42px "PingFang SC","Noto Sans CJK SC",sans-serif'
  c.textAlign='center'
  c.textBaseline='middle'
  for(let i=0;i<20;i++){
   const x=(i%4)*256,y=Math.floor(i/4)*128
   c.fillStyle=i<13?'#153e58':'#85301e'
   c.fillRect(x,y,256,128)
   c.strokeStyle='#e3c58c'
   c.lineWidth=3
   c.strokeRect(x+9,y+9,238,110)
   c.fillStyle='#fff6d9'
   c.fillText((i<13?'南安 '+(i+1):'芙蓉 '+(i-9))+' 号',x+128,y+65)
  }
  // Spare lower rows of the address atlas hold the two common signs.
  c.fillStyle='#233f46'
  c.fillRect(0,640,1024,116)
  c.fillStyle='#ead7ab'
  c.font='bold 58px "PingFang SC","Noto Sans CJK SC",sans-serif'
  c.fillText('学生公寓   STUDENT RESIDENCE',512,699)
  c.fillStyle='#345558'
  c.fillRect(0,760,194,264)
  c.fillStyle='#f3eade'
  c.font='bold 24px "PingFang SC","Noto Sans CJK SC",sans-serif'
  c.fillText('公 寓 公 告',97,785)
  for(let j=0;j<4;j++){
   const x=13+87*(j%2),y=810+99*(j>>1)
   c.fillStyle=['#eee5c9','#efece4','#bcdbdd','#f3d697'][j]
   c.fillRect(x,y,78,92)
   c.fillStyle='#6a6b6a'
   for(let u=0;u<7;u++)c.fillRect(x+9,y+22+u*9,u%3===0?42:60,3)
   c.fillStyle='#b65a37'
   c.fillRect(x+21,y+9,36,6)
  }
 })
 return atlas
}

// One atlas and one draw for all the addresses. Each plaque follows its
// stair core even on the rotated southeast return of Furong 4.
function plaques(cores:Map<T.Object3D,string>){
 const positions:number[]=[],uv:number[]=[]
 for(const [node,key] of cores){
  const i=Number(key.slice(1))+(key.startsWith('N')?-1:9)
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
   const p=new T.Vector3(2.52+(u-.5)*.77,1.82+(v-.5)*.385,6.812)
   // Meshopt moves the quantisation origin to the centre of the
   // vertices. Use the original metric basis of the symmetric stair.
   p.applyQuaternion(node.quaternion)
   p.x+=node.position.x
   p.y+=heights.get(key)!
   p.z+=node.position.z
   positions.push(p.x,p.y,p.z)
   uv.push((i%4+.006+.988*u)/4,1-(Math.floor(i/4)+.994-.988*v)/8)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.computeVertexNormals()
 const m=new T.MeshStandardMaterial({map:numbers(),emissiveMap:numbers()})
 glow(m,0xffdea2,1.25)
 const labels=new T.Mesh(g,m)
 labels.name='Apartment numbers'
 return labels
}

export function prepareNortheast(scene:T.Group,glazing:(m:T.MeshStandardMaterial)=>void){
 const seen=new Set<T.Material>()
 const cores=new Map<T.Object3D,string>()
 const batches=new Map<T.BufferGeometry,{nodes:T.Mesh[],detail:boolean}>()
 for(const root of scene.children){
  const key=root.name.split('_')[0],height=heights.get(key)
  if(height===undefined)throw Error('Unknown dormitory '+root.name)
  root.position.y+=height
  if(root.name.includes('_Mass0'))cores.set(root,key)
  const detail=root.name.includes('_Trim')
  root.traverse(o=>{
   if(!(o instanceof T.Mesh)||Array.isArray(o.material))return
   const m=o.material as T.MeshStandardMaterial
   if(!seen.has(m)){
    if(m.name==='CampusGlass')glazing(m)
    if(m.name==='CampusLamp')glow(m,0xffdb9a,2.9)
    seen.add(m)
   }
   o.castShadow=!detail&&m.name!=='CampusGlass'
   let batch=batches.get(o.geometry)
   if(!batch)batches.set(o.geometry,batch={nodes:[],detail})
   batch.nodes.push(o)
  })
 }
 scene.updateMatrixWorld(true)
 scene.add(plaques(cores))
 lobbies(scene,cores)
 const trim=new ApartmentTrim()
 trim.name='Apartment trim'
 scene.add(trim)
 for(const [geometry,{nodes,detail}] of batches){
  if(nodes.length<2)continue
  const base=nodes[0]
  const mesh=new T.InstancedMesh(geometry,base.material,nodes.length)
  mesh.name=(detail?'Trim_':'Silhouette_')+base.name
  mesh.castShadow=base.castShadow
  mesh.receiveShadow=base.receiveShadow
  const matrices=nodes.map(node=>node.matrixWorld)
  nodes.forEach((node,i)=>{
   mesh.setMatrixAt(i,matrices[i])
   node.removeFromParent()
  })
  mesh.computeBoundingSphere()
  if(detail){
   trim.batches.push({mesh,matrices,active:nodes.map(()=>true)})
   trim.add(mesh)
  }else scene.add(mesh)
 }
}

// Quantised stair cores include the southeast turn. Use the same pivot
// and finished floor level as the room numbers, including on that corner.
function lobbies(scene:T.Group,cores:Map<T.Object3D,string>){
 const detail=new FacadeDetails(58),box=detail.box.bind(detail)
 const positions:number[]=[],uv:number[]=[]
 for(const [node,key] of cores){
  const y=heights.get(key)!
  detail.section(node.position.x,y,node.position.z,2*Math.atan2(node.quaternion.y,node.quaternion.w))
  function panel(x:number,h:number,z:number,w:number,d:number,left:number,top:number,right:number,bottom:number){
   for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
    const p=new T.Vector3(x+(u-.5)*w,h+(v-.5)*d,z).applyQuaternion(node.quaternion)
    positions.push(p.x+node.position.x,p.y+y,p.z+node.position.z)
    uv.push((left+u*(right-left))/1024,1-(bottom+v*(top-bottom))/1024)
   }
  }
  panel(0,3.03,8.55,4.43,.464,8,646,1016,750)
  panel(-2.54,1.54,6.882,.748,1.04,3,763,191,1021)
  box(0,3.03,8.475,4.55,.533,.13,0x86643f)
  box(-2.54,1.54,6.815,.79,1.1,.11,0x684c33)
  box(-2.54,2.12,6.872,.86,.055,.24,0x293f48)
  // Contactless reader and indicator below the original house number.
  box(2.391,1.258,6.803,.236,.366,.086,0x263536)
  box(2.391,1.337,6.853,.18,.106,.018,0x74c9ad)
  for(let i=0;i<3;i++)box(2.391,1.157+i*.033,6.855,.105,.013,.02,0xd0c098)
  for(const side of [-1,1]){
   box(1.05*side,.23,6.839,1.992,.19,.054,0x40535c)
   for(let j=0;j<2;j++){
    const x=side*(.52+j*1.04)
    box(x,1.46,6.811,.954,.085,.025,0xa4c6c1)
    box(x,1.366,6.811,.954,.025,.025,0xd0c397)
   }
   for(const h of [.913,1.408])box(.13*side,h,6.874,.069,.052,.169,0xc29359)
   box(.13*side,1.16,6.964,.059,.544,.054,0xcf9a54)
   box(3.21*side,1.105,6.857,.61,.071,.214,0x8b6947)
   box(3.21*side,2.79,6.857,.652,.17,.214,0x636562)
   // Stone reveals and metal drip rails under the stair glazing.
   for(let j=0;j<5;j++){
    const h=3.4+j*3.15
    box(2.86*side,h+1.55,6.884,.108,2.855,.195,0xb19a75)
    box(1.45*side,h+.098,6.942,2.909,.073,.182,0x415c5c)
   }
  }
 }
 detail.finish(scene,'Apartment entrance hardware')
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.computeVertexNormals()
 const material=new T.MeshStandardMaterial({map:numbers(),emissiveMap:numbers()})
 glow(material,0xffdeb4,.84)
 const notices=new T.Mesh(g,material)
 notices.name='Apartment noticeboards'
 scene.add(notices)
}
