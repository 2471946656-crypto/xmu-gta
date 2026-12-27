import {facadeTrim} from './facadeTrim'
import * as T from 'three'
import { addWalkSurface } from './site'
import { buildingPads } from './xiangan'
import {boardingLevel,boardingPlatform,stopBase} from './furongStop'
import { furongBlocked,reserveFurong } from './furongSite'
import type { District } from './stream'
import plan from './furong.json'

const centre=buildingPads.find(p=>p.id==='lin')!.height
const dorms=buildingPads.find(p=>p.id==='furong-2')!.height
export const furongDistrict:District={
 id:'furong-center',url:'/FurongCenter.glb',
 bounds:[[104,212,-411,-350],[252,279,-378,-355],[307,390,-495,-336]],
 loadRadius:136,unloadRadius:178,reserve:reserveFurong,
 canRetry:(x,z)=>!furongBlocked(x,z,.94,0,true),
 collisions(){
  const release=reserveFurong()
  const detach=addWalkSurface((x,z)=>{
   if(x>252&&x<280)return boardingLevel(x,z)
   if(x<104||x>212||z> -350||z< -410)return
   for(let i=plan.decks.length-1;i>=0;i--){
    const [l,h,a,b,y]=plan.decks[i]
    if(x>=l&&x<=h&&-z>=a&&-z<=b)return centre+y
   }
  })
  return ()=>{detach();release()}
 }
}

// Storey data are linked in Blender. Batch each repeated glTF primitive
// after applying the surveyed pad height. Keep singletons spatially culled.
export function prepareFurong(scene:T.Group){
 for(const child of scene.children){
  const prefix=child.name.split('_')[0]
  if(!['LIN','FR','BUS'].includes(prefix))throw Error('Unknown Furong group '+child.name)
  child.position.y+=prefix==='LIN'?centre:prefix==='FR'?dorms:stopBase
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
 scene.add(boardingPlatform())
 for(const group of batches.values())for(const pieces of group.values()){
  if(pieces.length<2)continue
  const first=pieces[0]
  const batch=new T.InstancedMesh(first.geometry,first.material,pieces.length)
  batch.name='FR_Storeys_'+first.name
  batch.castShadow=first.castShadow
  batch.receiveShadow=first.receiveShadow
  pieces.forEach((part,i)=>{
   batch.setMatrixAt(i,part.matrixWorld)
   part.removeFromParent()
  })
  batch.computeBoundingSphere()
  scene.add(batch)
 }

 facadeTrim(scene,'Lin entrance',181,372,centre,0,68,box=>{
  const bronze=0xba8a48,granite=0xcfbfaa,shadow=0x453b36,steel=0x29404b
  // A recessed timber soffit surrounds the four original lamps.
  box(shadow,0,-1.78,4.907,18.01,3.7,.026)
  for(let j=0;j<19;j++){
   const v=-3.5+j*.18
   if(Math.abs(v+1.84)<.19)continue
   box(j%3===1?0xa16e49:0x855336,0,v,4.86,17.96,.13,.091)
  }
  for(const u of [-6.2,-2,2,6.2]){
   for(const s of [-1,1])box(bronze,u,-1.84+s*.13,4.872,1.71,.033,.07)
   box(steel,u,-1.84,4.912,1.77,.26,.03)
  }
  // Fluted capitals, a dark reveal below the balcony drip and paired
  // safety bands on the glazed doors. All pieces stay at the existing piers.
  for(const u of [-8.3,-4.06,0,4.06,8.3]){
   for(const [z,w,h,c] of [[1.06,.676,.33,granite],[1.24,.672,.045,shadow],
    [1.29,.702,.06,granite],[4.54,.665,.072,shadow],[4.63,.716,.11,granite],
    [4.73,.8,.09,shadow],[4.82,.91,.122,granite]])box(c,u,-2.35,z,w,w,h)
   for(const s of [-1,1])box(0x978574,u+s*.21,-2.662,2.92,.028,.018,3.24)
  }
  box(shadow,0,-3.68,5.014,18.11,.164,.106)
  box(bronze,0,-3.713,5.093,18.12,.14,.044)
  box(granite,0,-3.731,5.286,18.24,.198,.116)
  for(const u of [-6,-2,2,6]){
   for(const z of [1.962,2.043])box(0xb8c6bf,u,-.109,z,3.18,.019,.035)
   for(const s of [-1,1]){
    box(bronze,u+s*.164,-.237,2.07,.058,.049,.692)
    for(const z of [1.77,2.37])box(steel,u+s*.164,-.153,z,.07,.15,.064)
   }
   box(steel,u,-.105,1.021,3.19,.034,.189)
   box(steel,u,-.137,3.382,3.24,.165,.118)
  }
  for(let j=0;j<6;j++){
   const v=-5.2+.39*j,z=.036+.144*(j+1)
   box(0x7d7166,0,v-.005,z-.035,17.16,.014,.029)
   for(const u of [-8.52,-4,4,8.52])if(j===0||j===2||j===5)
    box(steel,u,v+.195,z+.021,.145,.139,.048)
  }
 })

 // Individual masonry reveals below the three residence balcony rows.
 for(const [x,y,a,n] of [[334.8,389.5,.83,15],[362.95,364.8,.83,15],[380.9,467,Math.PI/2,13]]){
  facadeTrim(scene,'Furong balconies',x,y,dorms,a,72,box=>{
   for(let j=1;j<=5;j++){
    box(0x6a5144,0,-5.932,3.2*j-.086,4*n,.125,.09)
    box(0xcbbcac,0,-5.9,3.2*j+.823,4*n,.13,.096)
    for(let k=0;k<n;k++){
     const u=(k+.5)*4-2*n+1.46
     for(let l=0;l<7;l++)box(0x4c595b,u,-5.82,3.2*j+1.08+l*.267,.907,.126,.061)
    }
   }
  })
 }
}
