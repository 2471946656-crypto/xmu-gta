import * as T from 'three'
import {world,cam,light,renderer} from '../../src/scene/engine'
import {human,loadCast,bag,type Role} from '../../src/scene/cast'
const q=new URLSearchParams(location.search)
const plane=new T.Mesh(new T.PlaneGeometry(150,150),new T.MeshStandardMaterial({color:0x9b9389,roughness:.94}))
plane.rotation.x=-Math.PI/2;plane.receiveShadow=true
world.add(plane)
const list=(q.get('roster')||'volunteer:0').split(',')
const scale=Number(q.get('d')||(list.length>1?3.1:1.93))
cam.position.set(Number(q.get('x')||0),Number(q.get('h')||1.52),scale)
cam.lookAt(Number(q.get('tx')||0),Number(q.get('ty')||.89),0)
cam.fov=Number(q.get('fov')||62);cam.updateProjectionMatrix()
await loadCast()
const actors=list.map((name,i)=>{
 const [role,n]=name.split(':')
 const index=Number(n)||0
 const actor=role==='bag'?null:human(index,role as Role)
 const luggage=(q.has('pull')||!actor)?bag(index):null
 const node=actor?actor.root:luggage!.root
 node.position.x=(i-.5*(list.length-1))*Number(q.get('spacing')||1.13)
 node.rotation.y=Number(q.get('yaw')||0)
 world.add(node)
 if(luggage){world.add(luggage.root);luggage.retract(Number(q.get('close')||0))}
 return {actor,luggage}
})
let start=performance.now(), last=0
function frame(){
 const t=Number(q.get('time')||1.341)+(q.has('run')?(performance.now()-start)/1000:0)
 for(const {actor,luggage} of actors){
  if(!actor)continue
  actor.pose(t,Number(q.get('speed')||0),q.has('wave'),!!luggage)
  if(luggage){
   const anchor=actor.grip.getWorldPosition(new T.Vector3())
   luggage.root.quaternion.copy(actor.root.quaternion)
   luggage.root.position.copy(anchor).sub(luggage.grip.position.clone().applyQuaternion(luggage.root.quaternion))
   luggage.root.position.y=0
   if(!last)console.log('Grip',anchor.toArray().map(i=>i.toFixed(4)).join(', '),'gap',luggage.grip.getWorldPosition(new T.Vector3()).distanceTo(anchor).toFixed(4))
  }
 }
 light(Number(q.get('light')||0),t)
 renderer.render(world,cam)
 if(!last)console.log('render',JSON.stringify(renderer.info.render))
 last=performance.now()
 if(q.has('run'))requestAnimationFrame(frame)
}
frame()
setTimeout(()=>{if(!q.has('run'))frame();document.title='Ready'},360)
