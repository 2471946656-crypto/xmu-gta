import type { Group } from 'three'

const X = 13.28, Z = -33.2, half = .48
// The side handle and luggage tag extend to .24 m and .16 m from the case centre.
const caseRadius = .29, helperRadius = .25
const ownerGap = .445 // .2453 m packed radius plus about .20 m for the feet
const distanceSquared = (x:number,z:number)=>
  Math.max(0,Math.abs(x-X)-half)**2+Math.max(0,Math.abs(z-Z)-half)**2
const occupied = (x:number,z:number,r:number)=>distanceSquared(x,z) < r*r
export const nearShelter = (x:number,z:number)=>distanceSquared(x,z)<=1
export const helperInShelter = ([x,z]:number[])=>occupied(x,z,helperRadius)

// The helper can catch up at 4.1 m/s but can only tuck back in at 1.7 m/s.
// Reserve enough distance to finish the sideways motion before the corner.
export function helperOffset(x:number,z:number,side:number) {
  const room=Math.max(0,Math.sqrt(distanceSquared(x,z))-helperRadius-.001)
  return Math.max(side,-room*1.7/4.1)
}

// Keep the case clear through changes of heading, including the brief moment when
// it trails behind the owner's hand. Use the same footprint as the deployed roof.
export function caseClearance(x:number,z:number):[number,number]|undefined {
  if (!occupied(x,z,caseRadius)) return
  const u=x-X, v=z-Z
  const dx=Math.sign(u)*Math.max(0,Math.abs(u)-half)
  const dz=Math.sign(v)*Math.max(0,Math.abs(v)-half)
  const d=Math.hypot(dx,dz), margin=caseRadius+.001
  if (d>0) return [dx*(margin/d-1),dz*(margin/d-1)]
  // A hand-off can put the centre inside the box. Choose the nearest face.
  return Math.abs(u)>Math.abs(v)
    ? [Math.sign(u)*(half+margin)-u,0]
    : [0,(v<0 ? -1 : 1)*(half+margin)-v]
}

// Sliding straight out of the roof can leave the case around the owner's ankles.
// The tangent at the corrected point is outside the entire convex footprint.
// Slide along that tangent to keep the packed case and the owner's feet apart.
export function caseTargetShift(x:number,z:number,owner:{x:number,z:number}) {
  const shift=caseClearance(x,z)
  if (!shift) return
  const [dx,dz]=shift, rx=x+dx-owner.x, rz=z+dz-owner.z
  if (rx*rx+rz*rz>=ownerGap*ownerGap) return shift
  const d=Math.hypot(dx,dz), tx=-dz/d, tz=dx/d
  const along=rx*tx+rz*tz, normal=rx*tz-rz*tx
  const slide=(along<0 ? -1 : 1)*Math.sqrt(ownerGap*ownerGap-normal*normal)-along
  return [dx+tx*slide,dz+tz*slide]
}

// If the hand-off crosses the shelter, follow its edge instead of teleporting
// the case to the far side or pinning it against the middle of a flat face.
function slideAlongRoof(x:number,z:number,tx:number,tz:number,step:number) {
  const dx=(tx-x)*step, dz=(tz-z)*step
  const shift=caseClearance(x+dx,z+dz)
  if (!shift) return [x+dx,z+dz]
  const [u,v]=shift
  const side=(tz-Z)*(x-X)-(tx-X)*(z-Z) < 0 ? -1 : 1
  const scale=side*Math.hypot(dx,dz)/Math.hypot(u,v)
  const a=x-v*scale, b=z+u*scale
  const [sx,sz]=caseClearance(a,b) ?? [0,0]
  return [a+sx,b+sz]
}

// When the grip changes sides, the line between two clear targets can cross
// the owner's feet. Sweep around the player on the side facing away from the hut.
export function slideCase(x:number,z:number,tx:number,tz:number,step:number,owner?:{x:number,z:number}) {
  const next=slideAlongRoof(x,z,tx,tz,step)
  if (!owner || !nearShelter(owner.x,owner.z) ||
      Math.hypot(next[0]-owner.x,next[1]-owner.z)>=ownerGap) return next
  const {x:px,z:pz}=owner
  const nx=Math.sign(px-X)*Math.max(0,Math.abs(px-X)-half)
  const nz=Math.sign(pz-Z)*Math.max(0,Math.abs(pz-Z)-half)
  const angle=(u:number,v:number)=>Math.atan2(nx*(v-pz)-nz*(u-px),nx*(u-px)+nz*(v-pz))
  const from=angle(x,z), to=angle(tx,tz)
  const turn=Math.min(Math.abs(to-from),step*Math.hypot(tx-x,tz-z)/ownerGap)
  const a=Math.atan2(nz,nx)+from+Math.sign(to-from)*turn
  const u=px+ownerGap*Math.cos(a), v=pz+ownerGap*Math.sin(a)
  const [sx,sz]=caseTargetShift(u,v,owner) ?? [0,0]
  return [u+sx,v+sz]
}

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
  loader.loadAsync('/npc/Tabby.glb').then(({scene})=>{
    pose = tabby(scene,level)
    prepare(scene)
    model = scene
  }).catch(error=>console.warn('Failed to load campus cat',error))
  return (t:number,p:{x:number,z:number,bx:number,bz:number,ba:number,ride:boolean,mode:number,
    lx:number,lz:number,helper:number,people:number[][]})=>{
    if (!pose || !model) return false
    const {x,z,bx,bz,ba,mode} = p
    // Old saves can put a student, helper, suitcase or parked bike inside the shelter.
    // Wait for the entire footprint to clear before adding either mesh or wall.
    const nearBike = Math.abs(bx-X)<1.5 && Math.abs(bz-Z)<1.5
    const groundCase = !p.ride || p.helper >= 0
    if (occupied(x,z,p.ride ? .39 : .43) || (groundCase && occupied(p.lx,p.lz,caseRadius)) ||
      p.people.some(helperInShelter) ||
      (nearBike && (occupied(bx,bz,.39) ||
      occupied(bx+.55*Math.sin(ba),bz-.55*Math.cos(ba),.39) ||
      occupied(bx-.55*Math.sin(ba),bz+.55*Math.cos(ba),.39)))) {
      remove?.()
      remove = undefined
      model.removeFromParent()
      return false
    }
    if (!remove) {
      world.add(model)
      remove = bounds(X-half,X+half,Z-half,Z+half,.45,'猫窝',{recoverOnLoad:true})
    }
    pose(t,x,z,mode===1)
    return true
  }
}
