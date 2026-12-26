import * as T from 'three'

// One draw for all close details of a parcel. Local axes are right, up,
// outward from the facade. Keep the envelope of the original batch so
// frustum culling remains conservative when the visible subset changes.
type Section = {center:T.Vector3, first:number, end:number, active:boolean}
export class FacadeDetails extends T.LOD {
 private sections:Section[]=[]
 private matrices:T.Matrix4[]=[]
 private colors:T.Color[]=[]
 private frame=new T.Matrix4()
 private batch?:T.InstancedMesh
 constructor(private distance=80){
  super()
 }
 section(x:number,y:number,z:number,yaw=-Math.PI/2){
  this.frame.makeRotationY(yaw).setPosition(x,y,z)
  const first=this.matrices.length
  this.sections.push({center:new T.Vector3(x,y,z),first,end:first,active:true})
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,color:number,roll=0,yaw=0){
  const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,yaw,roll,'YXZ'))
  matrix.scale(new T.Vector3(w,h,d)).setPosition(x,y,z)
  this.matrices.push(matrix.premultiply(this.frame))
  this.colors.push(new T.Color(color))
  this.sections[this.sections.length-1].end++
 }
 finish(root:T.Group,name:string,lit=false){
  const material=lit?new T.MeshBasicMaterial():new T.MeshStandardMaterial({roughness:.68})
  const batch=this.batch=new T.InstancedMesh(new T.BoxGeometry(),material,this.matrices.length)
  this.name=name
  batch.name=name+' instances'
  batch.receiveShadow=!lit
  this.collect()
  batch.computeBoundingSphere()
  this.add(batch)
  root.add(this)
 }
 private collect(){
  const batch=this.batch!
  let i=0
  for(const {first,end,active} of this.sections){
   if(!active)continue
   for(let j=first;j<end;j++){
    batch.setMatrixAt(i,this.matrices[j])
    batch.setColorAt(i++,this.colors[j])
   }
  }
  batch.count=i
  batch.visible=i>0
  batch.instanceMatrix.needsUpdate=true
  if(batch.instanceColor)batch.instanceColor.needsUpdate=true
 }
 override update(camera:T.Camera){
  let dirty=false
  for(const section of this.sections){
   const limit=this.distance+(section.active?12:0)
   const active=section.center.distanceToSquared(camera.position)<limit*limit
   if(active!==section.active){dirty=true;section.active=active}
  }
  if(dirty)this.collect()
 }
}
