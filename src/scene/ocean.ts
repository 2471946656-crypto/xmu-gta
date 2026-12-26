import {facadeTrim} from './facadeTrim'
import * as T from 'three'
import {addWalkSurface} from './site'
import {buildingPads} from './xiangan'
import {oriented,within,oceanBlocked,reserveOcean,showOceanRails} from './oceanSite'
import type {District} from './stream'
import plan from './ocean.json'

const pads=buildingPads.filter(p=>['NCD','XP','JQ','ZLQ'].includes(p.id))
const decks=plan.decks.map(v=>{
 const q=oriented(v)
 const pad=pads.find(({bounds:[l,r,a,b]})=>q.x>=l&&q.x<=r&&-q.y>=a&&-q.y<=b)
 if(!pad)throw Error('Ocean entrance outside its pad at '+q.x+','+q.y)
 q.h+=pad.height
 return q
})
export const oceanDistrict:District={
 id:'xa-ocean-eco',url:'/XA_OceanEco.glb',
 bounds:[...pads.map(({bounds:[l,r,a,b]}):[number,number,number,number]=>[l,r,a,b]),
  [-358,-162,-522,-487]],
 loadRadius:134,unloadRadius:174,reserve:reserveOcean,
 canRetry:(x,z)=>!oceanBlocked(x,z,.94,0,true),
 collisions(){
  const release=reserveOcean(),restore=showOceanRails()
  const detach=addWalkSurface((x,z)=>{
   if(x> -134||x< -353||z> -110||z< -432)return
   for(let i=decks.length-1;i>=0;i--)if(within(decks[i],x,z,0))return decks[i].h
  })
  return ()=>{detach();restore();release()}
 }
}

// The two stone bridges and promenade already contain absolute elevations.
// Each of the four faculties instead sits on its own level terrace.
export function prepareOcean(scene:T.Group){
 for(const child of scene.children){
  const prefix=child.name.split('_')[0]
  if(prefix==='DY')continue
  const pad=pads.find(p=>p.id===prefix)
  if(!pad)throw Error('Unknown faculty wing '+child.name)
  child.position.y+=pad.height
 }
 scene.updateMatrixWorld(true)
 const batches=new Map<T.BufferGeometry,Map<T.Material,T.Mesh[]>>()
 scene.traverse(node=>{
  if(!(node instanceof T.Mesh)||Array.isArray(node.material))return
  let group=batches.get(node.geometry)
  if(!group)batches.set(node.geometry,group=new Map())
  let parts=group.get(node.material)
  if(!parts)group.set(node.material,parts=[])
  parts.push(node)
 })
 for(const group of batches.values())for(const pieces of group.values()){
  if(pieces.length<2)continue
  const first=pieces[0]
  const batch=new T.InstancedMesh(first.geometry,first.material,pieces.length)
  batch.name='Ocean_Storeys_'+first.name
  batch.castShadow=first.castShadow
  batch.receiveShadow=first.receiveShadow
  pieces.forEach((part,i)=>{
   batch.setMatrixAt(i,part.matrixWorld)
   part.removeFromParent()
  })
  batch.computeBoundingSphere()
  scene.add(batch)
 }

 // Set out each portico from its own rotated doorway. The marine
 // laboratory is oblique to the other three facades.
 for(const [id,x,y,a] of plan.gates){
  const pad=pads.find(p=>p.id===id)!
  const {bays,floors}=id==='NCD'?{bays:15,floors:5}:id==='ZLQ'?
   {bays:30,floors:6}:{bays:id==='XP'?19:23,floors:id==='XP'?6:5}
  facadeTrim(scene,String(id)+' arcade',+x,+y,pad.height,+a,86,box=>{
   const limestone=0xe2d3bd,slate=0x38484a,pearl=0xeee3ce,brass=0xc7a266
   for(const u of [-6,-2,2,6]){
    for(const [z,size,h,c] of [[1.21,.71,.084,limestone],[1.292,.65,.055,slate],
     [3.195,.675,.062,slate],[3.256,.766,.076,pearl],[3.54,.826,.084,limestone]]){
     box(c,u,-3.47,z,size,size+.092,h)
    }
    for(const sign of [-1,1])box(0xa49a8b,u+sign*.194,-3.815,2.233,.036,.03,1.74)
   }
   for(const u of [-4,0,4]){
    // Fan-shaped red brick archivolt, alternating cut stone and a
    // projecting keystone. The inner radius leaves the opening clear.
    for(let j=0;j<19;j++){
     const t=(j+.5)*Math.PI/19,c=Math.cos(t),s=Math.sin(t)
     box(j===9?pearl:j%2===0?0x9b4839:0xb8583c,u+c*1.72,-3.895,3.37+s*1.72,
      .254,j===9?.242:.143,j===9?.343:.256,t-Math.PI/2)
     box(limestone,u+c*1.878,-3.934,3.37+s*1.878,.318,.134,.083,t-Math.PI/2)
    }
    // Bronze framing and frosted push bars on the glass under each arch.
    box(slate,u,-.113,2.978,3.142,.168,.128)
    box(brass,u,-.093,1.476,3.052,.035,.064)
    for(const sign of [-1,1])box(brass,u+sign*.77,-.094,1.8,.048,.076,2.42)
   }
   for(const sign of [-1,1]){
    box(brass,sign*3.219,-4.245,5.64,.054,.04,1.22)
    for(let i=0;i<9;i++)box(pearl,sign*(3.49+i*.362),-4.107,5.742,.154,.176,.203)
   }
   const width=({XP:3.11,JQ:2.65,ZLQ:3.25,NCD:2.96})[pad.id as 'XP'|'JQ'|'ZLQ'|'NCD']
   for(let row=0;row<floors-1;row++){
    const h=5.33+row*3.97
    for(let bay=0;bay<bays;bay++){
     const u=(bay-Math.floor(bays/2))*4
     box(0x8c7260,u,-.253,h+.756,width+.22,.24,.055)
     box(slate,u,-.315,h+3.318,width+.11,.252,.071)
     if(id!=='ZLQ')box(limestone,u,-.299,h+3.459,width+.31,.676,.155)
     for(const sign of [-1,1])
      box(0x9c8a78,u+sign*(width/2-.204),-.252,h+3.223,.176,.428,.172)
    }
   }
   const eave=5.33+(floors-1)*3.97
   for(let j=0;j<bays*4;j++){
    const u=j+.5-bays*2-(bays%2?0:2)
    box(j%4===0?0x83422e:0xab573e,u,-.609,eave-.145,.208,1.175,.224)
   }
  })
 }
}
