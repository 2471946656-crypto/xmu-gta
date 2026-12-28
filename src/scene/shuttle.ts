import * as T from 'three'
import { darkness, wetness } from './engine'
import { caseBarrier, type Travellers } from './npc'
import { joinVehicleParts } from './transport'
import { land } from './xiangan'
import type { District } from './stream'

// Along the apartment stop's existing pull-off. +X points towards the
// northbound exit and +Z faces the platform. Leave both end ramps clear.
const yaw=.67, c=Math.cos(yaw), s=Math.sin(yaw)
const X=267.08-3.5*c-4.39*s, Z=-363.52+3.5*s-4.39*c
export const shuttleDistrict:District={
  id:'furong-shuttle',url:'/veh/Shuttle.glb',bounds:[[X,X,Z,Z]],
  loadRadius:112,unloadRadius:144,
}

// Mirrors and the pitched roof overhang the step. Follow the slanted
// vehicle rather than closing the diagonal walkway with a world AABB.
export const shuttleBarrier=caseBarrier(X,Z,2.45,1.02,yaw)
let parked:T.Group|undefined
export function shuttleBlocked(x:number,z:number,r:number,y:number) {
  return parked?.visible && y<2.3 && shuttleBarrier.occupied(x,z,r)
}

// An old save or a late network response may put someone in the bay.
// Wait until clear, then show the model and enable its collider together.
export function updateShuttle(p:Travellers, suppressed = false) {
  if (!parked) return false
  parked.visible = !suppressed && !shuttleBarrier.inUse(p)
  return parked.visible
}

function tyreHeight(u:number,v:number) {
  return land.height(X+c*u+s*v,Z-s*u+c*v)
}

// The parked version needs no per-frame steering. Bake its fixed pose once
// per LOD, keeping the original hub/door pivots in the source GLB. Reuse
// transport’s vertex colours and per-vertex roughness and metallic channels.
function parkedBody(root:T.Object3D) {
  const parts:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[]
  root.traverse(o=>{
    if (!(o instanceof T.Mesh)) return
    const m=o.material as T.MeshStandardMaterial
    if (!m.transparent && !m.emissive.getHex()) parts.push(o)
  })
  const geometry=joinVehicleParts(parts,root)
  geometry.deleteAttribute('plateUv')
  const material=new T.MeshStandardMaterial({vertexColors:true})
  material.name='Shuttle_Finish'
  material.onBeforeCompile=shader=>{
    shader.uniforms.shuttleRain=wetness
    shader.vertexShader='attribute vec4 finish; varying vec2 vCoat;\n'+shader.vertexShader
      .replace('#include <color_vertex>','#include <color_vertex>\n vCoat=finish.xy;')
    shader.fragmentShader='varying vec2 vCoat; uniform float shuttleRain;\n'+shader.fragmentShader
      .replace('#include <roughnessmap_fragment>',
        'float roughnessFactor=vCoat.x*(1.-.32*shuttleRain*(1.-smoothstep(.3,.55,vCoat.x)));')
      .replace('#include <metalnessmap_fragment>','float metalnessFactor=vCoat.y;')
  }
  const body=new T.Mesh(geometry,material)
  body.receiveShadow=body.castShadow=true
  for (const part of parts) part.removeFromParent()
  root.add(body)
}

export function prepareShuttle(scene:T.Group) {
  const near=scene.getObjectByName('Shuttle_Near')
  const far=scene.getObjectByName('Shuttle_Far')
  if (!near || !far) throw Error('Missing shuttle LOD')
  scene.updateMatrixWorld(true)
  parkedBody(near)
  parkedBody(far)
  const lod=new T.LOD()
  lod.addLevel(near,0)
  lod.addLevel(far,36,.14)
  scene.add(lod)
  // A rigid chassis follows the plane fitted to all four wheel contacts.
  const fl=tyreHeight(1.55,-.65),fr=tyreHeight(1.55,.65)
  const rl=tyreHeight(-1.55,-.65),rr=tyreHeight(-1.55,.65)
  const pitch=Math.atan((fl+fr-rl-rr)/6.2)
  const roll=Math.atan((fl+rl-fr-rr)/2.6)
  scene.rotation.set(roll,yaw,pitch,'YXZ')
  scene.position.set(X,(fl+fr+rl+rr)/4,Z)
  scene.traverse(o=>{
    if (!(o instanceof T.Mesh)) return
    const m=o.material as T.MeshStandardMaterial
    if (m.transparent) {
      o.castShadow=false
      m.depthWrite=false
      m.forceSinglePass=true
    }
    // Keep the authored light colour and daylight brightness, including
    // backlit destination text. No extra shadow maps or point lights.
    const boost=m.name==='Shuttle_Head'?15:m.name==='Shuttle_Tail'?10:m.name==='Shuttle_LED'?1.35:0
    if (!boost) return
    const day=m.emissiveIntensity
    m.onBeforeRender=()=>{
      m.emissiveIntensity=day*(darkness.value?boost:wetness.value?Math.sqrt(boost):1)
    }
  })
  scene.addEventListener('added',()=>{parked=scene})
  scene.addEventListener('removed',()=>{if(parked===scene)parked=undefined})
}
