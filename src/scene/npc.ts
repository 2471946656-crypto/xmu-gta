import type { Group } from 'three'

const X = 13.28, Z = -33.2

// Blender empties retain their authored pivots after meshopt quantizes each child mesh.
export function tabby(root: Group, ground: (x:number, z:number)=>number) {
  root.name = 'XianganTabby'
  root.position.set(X, ground(X,Z), Z)
  root.rotation.y = Math.atan2(-.8,.6)
  function joint(name:string) {
    const node = root.getObjectByName(name)
    if (!node) throw Error('Tabby.glb missing '+name)
    return node
  }
  const neck = joint('TabbyNeck'), lids = joint('TabbyBlink')
  const tail = joint('TabbyWag'), awning = joint('TabbySlide')
  let previous = -Infinity, wet = 0, curious = 0
  return function pose(t:number, x:number, z:number, rain:boolean) {
    const d2 = (x-X)**2+(z-Z)**2
    const dt = t-previous
    if (dt>=0 && dt<(d2<64 ? 0 : d2<625 ? .1 : .5)) return
    previous = t
    const damp = dt<0 ? 1 : 1-Math.exp(-5*dt)
    wet += (Number(rain)-wet)*damp
    curious += (Number(d2<9 && !rain)-curious)*damp
    // The forepaws never slide when a visitor approaches or the canvas rolls out.
    const blink = Math.max(0,1-Math.abs(t%4.7-.16)/.13)
    lids.scale.y = 1-.98*Math.max(wet,blink)
    lids.scale.z = 1-.30*Math.max(wet,blink)
    neck.rotation.set(.053+.066*wet-.27*curious+.014*Math.sin(2.9*t),
      .12*Math.sin(1.37*t)*curious, .037*Math.sin(1.8*t), 'YXZ')
    tail.rotation.y = (.025+.086*curious)*Math.sin(3.3*t)-.036
    awning.position.z = -.125+.281*wet
  }
}

// The animal is optional. A failed request must not block arrival or leave a solid
// object behind. Keep it loaded, since there is only one small model at the gate.
export function welcomeCat({loader, world, prepare, bounds, level}:typeof import('../world')) {
  let pose:ReturnType<typeof tabby>|undefined, model:Group|undefined
  let remove:(()=>void)|undefined
  const occupied = (x:number,z:number,r:number)=>
    Math.max(0,Math.abs(x-X)-.48)**2+Math.max(0,Math.abs(z-Z)-.48)**2 < r*r
  loader.loadAsync('/npc/Tabby.glb').then(({scene})=>{
    pose = tabby(scene,level)
    prepare(scene)
    model = scene
  }).catch(error=>console.warn('Failed to load campus cat',error))
  return (t:number,p:{x:number,z:number,bx:number,bz:number,ba:number,ride:boolean,mode:number})=>{
    if (!pose || !model) return
    const {x,z,bx,bz,ba,mode} = p
    // Old saves can put a student or parked bike inside the new shelter.
    // Wait for the entire footprint to clear before adding either mesh or wall.
    const nearBike = Math.abs(bx-X)<1.5 && Math.abs(bz-Z)<1.5
    if (occupied(x,z,p.ride ? .39 : .43) || (nearBike && (occupied(bx,bz,.39) ||
      occupied(bx+.55*Math.sin(ba),bz-.55*Math.cos(ba),.39) ||
      occupied(bx-.55*Math.sin(ba),bz+.55*Math.cos(ba),.39)))) {
      remove?.()
      remove = undefined
      model.removeFromParent()
      return
    }
    if (!remove) {
      world.add(model)
      remove = bounds(X-.48,X+.48,Z-.48,Z+.48,.45,'猫窝')
    }
    pose(t,x,z,mode===1)
  }
}
