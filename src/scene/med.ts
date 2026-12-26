import {facadeTrim} from './facadeTrim'
import * as T from 'three'
import {addWalkSurface} from './site'
import {buildingPads,roadGrade} from './xiangan'
import {zone,intersects,medBlocked,reserveMed} from './medSite'
import type {District} from './stream'
import plan from './med.json'

const pads=new Map(buildingPads.map(p=>[p.id,p.height]))
pads.set('SW',roadGrade(-585,-1329))
const decks=plan.steps.map(v=>{
 const q=zone(v)
 q.h+=pads.get(q.id)!
 return q
})
export const medDistrict:District={
 id:'xa-med-bio',url:'/XA_MedBio.glb',
 bounds:[[-224,34,-1370,-1110],[-455,-130,-1545,-1427],
  [-408,-267,-1348,-1183],[-592,-460,-1510,-1303]],
 loadRadius:123,unloadRadius:167,reserve:reserveMed,
 canRetry:(x,z)=>!medBlocked(x,z,.94,0,true),
 collisions(){
  const release=reserveMed()
  const detach=addWalkSurface((x,z)=>{
   if(x>35||x< -570||z> -1100||z< -1546)return
   let top:number|undefined
   for(const q of decks)if(intersects(q,x,z,0))top=Math.max(top??-Infinity,q.h)
   return top
  })
  return ()=>{release();detach()}
 }
}

export function prepareMed(scene:T.Group){
 for(const child of scene.children){
  const id=child.name.split('_')[0]
  const h=pads.get(id)
  if(h===undefined)throw Error('Unexpected medical building '+child.name)
  child.position.y+=h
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
  batch.name='Med_Bays_'+first.name
  batch.castShadow=first.castShadow
  batch.receiveShadow=first.receiveShadow
  pieces.forEach((part,i)=>{
   batch.setMatrixAt(i,part.matrixWorld)
   part.removeFromParent()
  })
  batch.computeBoundingSphere()
  scene.add(batch)
 }
 // A multi-material bay arrives as a wrapper with one primitive per
 // material. All its children were moved into instanced draws above.
 for(const node of [...scene.children]){
  if(node.name.includes('_Bay')&&!(node instanceof T.Mesh)&&!node.children.length)
   node.removeFromParent()
 }

 facadeTrim(scene,'Observatory shutters',-62,1274.8,pads.get('OBS')!,-Math.PI/2,82,box=>{
  const ivory=0xe3d9c5,stone=0xb6a594,bronze=0x8c6445,graphite=0x344650
  // The bearing ring and the sliding meridional shutters are concentric
  // with the two existing spherical shells, including their offset drums.
  for(const [x,y,r] of [[15.11,4.96,4],[4.51,2.26,1.5]]){
   const equator=10.49+.96*r
   for(let j=0;j<40;j++){
    const t=j*Math.PI/20,c=Math.cos(t),s=Math.sin(t)
    box(graphite,x+(r+.055)*c,y+(r+.055)*s,equator-.092,r*.166,.094,.098,0,t+Math.PI/2)
    if(j%2===0)box(0xbca37e,x+(r+.094)*c,y+(r+.094)*s,equator-.19,
     .11*r,.095,.18,0,t+Math.PI/2)
   }
   for(let j=0;j<32;j++){
    const t=(j+.5)*Math.PI/32,c=Math.cos(t),s=Math.sin(t)
    const span=r*.102
    // A dark meeting joint sits between two pale raised guides.
    box(graphite,x,y+(r+.03)*c,equator+(r+.03)*s,span,.036*r,.044,t+Math.PI/2,Math.PI/2)
    for(const side of [-1,1]){
     box(0x9babb0,x+side*r*.205,y+r*.998*c,equator+r*.998*s,
      span,.041*r,.078,t+Math.PI/2,Math.PI/2)
    }
   }
  }
  for(const u of [2.36,6.34,18.1]){
   // Radial fanlight muntins, stone voussoirs and a narrow projecting sill.
   for(let j=0;j<13;j++){
    const t=(j+.5)*Math.PI/13,c=Math.cos(t),s=Math.sin(t)
    box(j===6?ivory:j%2===0?0xd7bda7:0xccaa92,u+c*1.078,-.31,
     7.94+s*1.078,.242,.168,j===6?.283:.169,t-Math.PI/2)
   }
   for(let j=1;j<6;j++){
    const t=j*Math.PI/6
    box(graphite,u+.5*Math.cos(t),-.19,7.94+.5*Math.sin(t),1,.073,.051,t)
   }
   box(bronze,u,-.213,7.94,2,.15,.111)
   box(stone,u,-.25,1.967,2.39,.49,.156)
   box(0x715449,u,-.265,5.276,2.14,.21,.106)
   for(const side of [-1,1])for(const h of [2.067,8.942])
    box(ivory,u+side*1.29,-.163,h,.417,.415,.237)
  }
  for(const side of [-1,1]){
   box(stone,12.4+side*3.128,-.164,5.34,.304,.377,7.7)
   box(bronze,12.4+side*3.128,-.363,5.34,.075,.05,7.68)
   box(bronze,12.4+side*.193,-.193,3.164,.072,.145,.821)
  }
  box(graphite,12.4,-2.427,5.013,7.032,.136,.193)
  box(0xcdac76,12.4,-2.504,5.036,7.043,.066,.057)
  for(let j=0;j<9;j++)box(0x9d7462,12.4+(j-4)*.745,-1.162,4.83,.079,2.36,.129)
  box(stone,10.3,-.397,10.246,21.42,.157,.147)
  for(let j=0;j<34;j++){
   const u=.17+j*.615
   // Leave the full width of the observatory nameplate unobstructed.
   if(Math.abs(u-12.4)>2.5)box(ivory,u,-.192,9.969,.193,.34,.282)
  }
  for(const [n,u,v,w,h] of [[6,10.3,-7.71,25.98,0],[8,12.4,-4.9,6.36,.84]]){
   for(let j=0;j<n;j++)box(0x887e70,u,v+j*.38-.008,h+(j+1)*.14-.056,w,.024,.047)
  }
 })

 // All of the medical wings share the same porch module, including the
 // rotated teaching blocks. Their entrance anchors are authored in Blender.
 for(const [key,x,west,angle] of plan.entries){
  if(key==='OBS')continue
  facadeTrim(scene,key+' stone porch',+x,+west,pads.get(String(key))!,+angle,52,box=>{
   for(const u of [-5.01,-2,2,5.01]){
    box(0xa18f7c,u,-2.48,1.476,.682,.682,.082)
    box(0xd1bfac,u,-2.48,1.553,.617,.617,.077)
    box(0x786557,u,-2.48,3.978,.632,.632,.108)
    box(0xdbcab4,u,-2.48,4.246,.888,.888,.078)
   }
   box(0x6f5140,0,-3.355,4.38,11.957,.157,.082)
   for(let i=0;i<24;i++)box(0x986143,(i-11.5)*.489,-2.949,4.222,.169,.744,.133)
   for(const u of [-4,0,4])for(const side of [-1,1]){
    box(0xad864c,u+side*.16,-.172,1.903,.052,.136,.73)
   }
  })
 }
}
