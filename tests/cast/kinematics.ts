import * as T from 'three'
import {cam} from '../../src/scene/engine'
import {bag,human,type Role} from '../../src/scene/cast'
type User = ReturnType<typeof human>
const point=new T.Vector3(),mark=new T.Vector3()
function auditActor(actor:User) {
 const {root,grip,pose}=actor
 const meshes:T.SkinnedMesh[]=[]
 root.traverse(o=>{if(o instanceof T.SkinnedMesh)meshes.push(o)})
 const near=meshes.find(m=>m.name.endsWith('Near'))!
 const names=near.skeleton.bones.map(b=>b.name.split('_').pop())
 const skin=near.geometry.getAttribute('skinIndex')
 const sole:number[]=[],fingers:number[]=[]
 for(let i=0;i<skin.count;i++){
  const bone=names[skin.getX(i)]||''
  if(bone.startsWith('Foot'))sole.push(i)
  if(['HandL','FoldL','CurlL','ThumbL'].includes(bone))fingers.push(i)
 }
 const shell=bag(2),height=1.55
 let gripRange=[Infinity,-Infinity],shoeRange=[Infinity,-Infinity],closest=Infinity,deep=0
 let maxLift=0,handSpan=0,gripDrift=0
 cam.position.set(0,height,1.72)
 let phase=0
 const expected=new T.Vector3(.414,.917,-.227)
 for(let i=0;i<48;i++) {
  const t=i/24
  pose(t,1.33,true,true)
  root.updateMatrixWorld(true)
  grip.getWorldPosition(mark)
  if(!Number.isFinite(mark.y))throw Error('Invalid palm '+root.name)
  gripRange[0]=Math.min(gripRange[0],mark.y)
  gripRange[1]=Math.max(gripRange[1],mark.y)
  gripDrift=Math.max(gripDrift,mark.distanceTo(expected))
  let min=Infinity,hi=-Infinity
  for(const k of sole){
   near.getVertexPosition(k,point).applyMatrix4(near.matrixWorld)
   min=Math.min(min,point.y)
   hi=Math.max(hi,point.y)
  }
  maxLift=Math.max(maxLift,hi)
  shoeRange[0]=Math.min(shoeRange[0],min)
  shoeRange[1]=Math.max(shoeRange[1],min)
  if(i===0)for(const k of fingers){
   near.getVertexPosition(k,point).applyMatrix4(near.matrixWorld)
   const radial=Math.hypot(point.y-mark.y,point.z-mark.z)
   if(Math.abs(point.x-mark.x)<.066){
    if(radial<.007)deep++
    if(radial<.021)handSpan=Math.max(handSpan,Math.abs(point.x-mark.x))
    closest=Math.min(closest,radial)
   }
  }
  phase=t
 }
 const lod=[]
 for(const d of [1,10,30,95]) {
  cam.position.z=d
  pose(phase+.04,1.2,false,false)
  const visible=meshes.filter(m=>m.visible)
  if(visible.length!==1)throw Error('LOD overlap '+root.name)
  lod.push([visible[0].name.split('_').pop(),visible[0].geometry.index!.count/3])
 }
 const rounded=(a:number)=>Number(a.toFixed(5))
 return {name:root.name,palm:gripRange.map(rounded),gripDrift:rounded(gripDrift),soles:shoeRange.map(rounded),maxLift:rounded(maxLift),grip: {deep,closest:rounded(closest),handSpan:rounded(handSpan)},lod}
}
export function audit(){
 const out=[]
 for(const [role,id] of [['volunteer',0],['volunteer',1],['guard',0],['staff',0],['student',0],['student',1]] as [Role,number][])out.push(auditActor(human(id,role)))
 const box=bag()
 box.root.updateMatrixWorld(true)
 const bounds=new T.Box3().setFromObject(box.root,true)
 const open=box.grip.position.y
 box.retract(1)
 box.root.updateMatrixWorld(true)
 const closed=box.grip.position.y
 return {out,luggage:{width:bounds.max.x-bounds.min.x,depth:bounds.max.z-bounds.min.z,ground:bounds.min.y,open,closed}}
}
