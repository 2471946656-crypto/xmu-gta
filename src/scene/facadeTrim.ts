import * as T from 'three'

// Local coordinates follow the source models: u along the facade, v into
// the building, h above the pad. Roll turns a bar in the facade plane.
type Box=(colour:number,u:number,v:number,h:number,w:number,d:number,height:number,roll?:number,yaw?:number)=>void

export function facadeTrim(scene:T.Group,name:string,
 x:number,west:number,pad:number,angle:number,range:number,build:(box:Box)=>void){
 const transforms:T.Matrix4[]=[],colours:number[]=[]
 const local=new T.Object3D()
 build((colour,u,v,h,w,d,height,roll=0,yaw=0)=>{
  local.position.set(u,h,-v)
  local.rotation.set(0,yaw,roll,'YXZ')
  local.scale.set(w,height,d)
  local.updateMatrix()
  transforms.push(local.matrix.clone())
  colours.push(colour)
 })
 if(!transforms.length)return
 const mesh=new T.InstancedMesh(new T.BoxGeometry(),
  new T.MeshStandardMaterial({roughness:.59,metalness:.14}),transforms.length)
 const colour=new T.Color()
 transforms.forEach((m,i)=>{
  mesh.setMatrixAt(i,m)
  mesh.setColorAt(i,colour.setHex(colours[i]))
 })
 mesh.computeBoundingSphere()
 mesh.castShadow=mesh.receiveShadow=true
 // Decorative profiles are neither walking surfaces nor obstacles. Keep
 // the existing stairs and collision table authoritative for picking.
 mesh.raycast=()=>{}
 const lod=new T.LOD()
 lod.name=name
 lod.position.set(x,pad,-west)
 lod.rotation.y=angle
 lod.addLevel(mesh,0)
 const far=new T.Group()
 far.visible=false
 lod.addLevel(far,range,.12)
 scene.add(lod)
}
