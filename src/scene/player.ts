/// <reference types="vite/client" />
import * as T from 'three'
import {loader} from './engine'
import {human,loadCast,type MotionInput} from './cast'
import {packMotion} from './packMotion'

type Player={
 root:T.Object3D
 pose:(t:number,dt:number,speed:number,wave:boolean,pulling:boolean,crank?:number,rail?:T.Vector3,motion?:MotionInput)=>void
}

export async function loadPlayer():Promise<Player>{
 // The luggage also uses Cast, regardless of the development override.
 const cast=loadCast()
 if(import.meta.env.DEV && import.meta.env.VITE_LOCAL_PLAYER_URL){
  await cast
  try{return await localPlayer(import.meta.env.VITE_LOCAL_PLAYER_URL)}
  catch(error){console.warn('Local player unavailable, using Cast',error)}
 }
 // The follow camera only needs one level of detail. Keep the stock
 // CampusB rig available for offline caches missing the new costume.
 const [student]=await Promise.all([
  loader.loadAsync('/char/Arrival.glb').then(({scene})=>{
   const rig=scene.getObjectByName('Arrival_Rig')
   if(!rig?.getObjectByName('Arrival_Near'))throw Error('Missing arrival student')
   return human(1,'student',rig)
  }).catch(async error=>{
   console.warn('Arrival outfit unavailable, using CampusB',error)
   await cast
   return human(1)
  }),
  cast,
 ])
 const follow=packMotion(student.root)
 student.root.name='Player'
 return {
  root:student.root,
  pose(t,dt,speed,wave,pulling,crank,rail,motion){
   student.pose(t,speed,wave,pulling,crank,rail,motion)
   follow?.(t,speed,motion?.turn??0,crank!==undefined||!!motion?.reset)
  },
 }
}

// Optional legacy rig. No local model URL or joint names in the production game.
async function localPlayer(url:string):Promise<Player>{
 const {scene,animations}=await loader.loadAsync(url)
 const root=new T.Group()
 root.name='Player'
 root.add(scene)
 scene.traverse(o=>o.castShadow=true)
 const box=new T.Box3().setFromObject(scene,true)
 const ratio=1.78/box.getSize(new T.Vector3()).y
 const mixer=new T.AnimationMixer(scene)
 const clips=Object.fromEntries(animations.map(a=>[a.name,mixer.clipAction(a)]))
 if(!clips.Idle||!clips.Walk||!Number.isFinite(ratio))throw Error('Invalid local rig')
 scene.scale.multiplyScalar(ratio)
 scene.position.y-=box.min.y*ratio
 const feet=['Joint_51','Joint_57'].map(n=>scene.getObjectByName(n))
 const arms=['Joint_36','Joint_44'].map(n=>scene.getObjectByName(n))
 let motion=clips.Idle.play()
 return {
  root,
  pose(t,dt,speed,wave,pulling,crank){
   const riding=crank!==undefined
   root.position.y=riding?.57:0
   root.rotation.x=riding?.17:0
   const active=!riding&&speed>.08?clips.Walk:clips.Idle
   if(motion!==active){
    motion.fadeOut(.19)
    motion=active.reset().fadeIn(.19).play()
   }
   mixer.update(dt*(speed>3&&!riding?1.63:1))
   if(riding){
    for(let i=0;i<2;i++){
     const s=i*2-1
     feet[i]?.position.set(.235*s,(.34+s*.16*Math.cos(crank)-.57)/ratio,(s*.16*Math.sin(crank)+.11)/ratio)
     const arm=arms[i]
     if(arm){
      arm.position.set(s*.53,.15,.32)
      arm.rotation.x=-1
     }
    }
   }else if(pulling&&arms[1]){
    arms[1].position.set(.84,.33,-.04)
    arms[1].rotation.x=.47
   }
  },
 }
}
