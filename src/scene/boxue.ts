import * as T from 'three'
import {glow} from './engine'
import {level} from './site'
import {boxueBenches,boxueLights,boxuePalms,boxueShrubs} from './boxueSite'

// Link to the two planted terrace masters already in this GLB. Meshopt
// places the node origin at its packed bounds, not at the foot of the
// trunk. Keep its scale and align the real foot before district batching.
export function plantBoxue(scene:T.Group,base:number){
 for(const [part,items] of [['FanPalm',boxuePalms],['Flowerbed',boxueShrubs]] as const){
  const master=scene.children.find(o=>o.name.includes('_'+part))!
  const palm=part==='FanPalm'
  for(const [i,[x,z,size]] of items.entries()){
   const copy=master.clone()
   copy.name='B1_'+part+'_'+i
   copy.rotation.set(0,i*2.4,0)
   copy.scale.multiplyScalar(size??.81)
   copy.position.set(0,0,0)
   copy.updateMatrixWorld(true)
   const trunk=palm?copy.children.find(o=>o instanceof T.Mesh&&o.material.name==='Bark')!:copy
   const bounds=new T.Box3().setFromObject(trunk,true)
   const middle=bounds.getCenter(new T.Vector3())
   copy.position.set(x-middle.x,level(x,z)-base-bounds.min.y+(palm?.05:-.14),z-middle.z)
   scene.add(copy)
  }
 }
}

// Match the 1.5 m granite rims, 1.96 m teak benches and 84 cm garden
// lights from XmuKit. The downhill footings extend into the graded bank.
export function furnishBoxue(scene:T.Group){
 const parts:{matrix:T.Matrix4,color:T.Color}[]=[]
 function box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,tilt=0){
  const matrix=new T.Matrix4().makeRotationX(tilt).scale(new T.Vector3(w,h,d))
  parts.push({matrix:matrix.setPosition(x,y,z),color:new T.Color(c)})
 }
 const stone=0xcec6b4,steel=0x354040,teak=0x94512c
 for(const [x,z] of boxuePalms){
  const y=level(x,z)
  box(x,y+.013,z,1.24,.17,1.24,0x4b4035)
  for(const s of [-1,1]){
   box(x+.685*s,y,z,.13,.254,1.5,stone)
   box(x,y,z+.685*s,1.24,.254,.13,stone)
   for(let i=-5;i<=5;i++){
    box(x+i*.104,y+.108,z+.493*s,.04,.02,.24,steel)
    if(Math.abs(i)<=3)box(x+.493*s,y+.108,z+i*.104,.24,.02,.04,steel)
   }
  }
 }
 for(const [x,z,s] of boxueBenches){
  const y=level(x,z)
  for(const sign of [-1,1]){
   const u=x+.71*sign,bottom=level(u,z)-.06
   box(u,(bottom+y+.4)/2,z,.18,y+.4-bottom,.5,stone)
   box(u,y+.4,z,.19,.035,.545,steel)
   box(u,y+.63,z+.238*s,.065,.59,.04,steel,.298*s)
   box(u,y+.53,z-.2*s,.048,.2,.045,steel)
   box(u,y+.645,z,.082,.042,.54,teak)
  }
  for(let i=0;i<6;i++)box(x,y+.437,z+(i-2.5)*.09,1.96,.044,.083,i%2?teak:0xb16c3d)
  for(let i=0;i<4;i++)
   box(x,y+.585+i*.101,z+(.196+i*.031)*s,1.953,.09,.044,i%2?teak:0xb16c3d,.298*s)
 }
 const light=new T.MeshStandardMaterial({color:0xffedcf})
 glow(light,0xffdb98,2.8)
 const lamps=new T.InstancedMesh(new T.BoxGeometry(.166,.218,.166),light,boxueLights.length)
 lamps.name='Boxue garden lights'
 for(const [i,[x,z]] of boxueLights.entries()){
  const y=level(x,z)
  box(x,y+.017,z,.26,.12,.26,stone)
  box(x,y+.29,z,.156,.43,.156,steel)
  box(x,y+.49,z,.221,.034,.221,0xba8a48)
  for(const a of [-1,1])for(const b of [-1,1])
   box(x+.087*a,y+.612,z+.087*b,.017,.224,.017,steel)
  lamps.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y+.612,z))
  box(x,y+.747,z,.26,.054,.26,steel)
  box(x,y+.797,z,.191,.052,.191,steel)
  box(x,y+.831,z,.068,.018,.068,0xba8a48)
 }
 const fittings=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshStandardMaterial({roughness:.67}),parts.length)
 fittings.name='Boxue forecourt'
 parts.forEach(({matrix,color},i)=>{fittings.setMatrixAt(i,matrix);fittings.setColorAt(i,color)})
 fittings.castShadow=fittings.receiveShadow=true
 scene.add(lamps,fittings)
}
