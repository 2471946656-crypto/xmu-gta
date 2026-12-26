/// <reference types="vite/client" />
import * as T from 'three'
import {loader} from './engine'
import {human,loadCast} from './cast'

type Player={
 root:T.Object3D
 pose:(t:number,dt:number,speed:number,wave:boolean,pulling:boolean,crank?:number,rail?:T.Vector3)=>void
}

export async function loadPlayer():Promise<Player>{
 // The luggage also uses Cast, regardless of the development override.
 await loadCast()
 if(import.meta.env.DEV && import.meta.env.VITE_LOCAL_PLAYER_URL){
  try{return await localPlayer(import.meta.env.VITE_LOCAL_PLAYER_URL)}
  catch(error){console.warn('Local player unavailable, using Cast',error)}
 }
 const student=human(1)
 student.root.name='Player'
 return {
  root:student.root,
  pose(t,dt,speed,wave,pulling,crank,rail){
   student.pose(t,speed,wave,pulling,crank,rail)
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
