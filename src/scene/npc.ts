import type { Group } from 'three'

const X = 13.28, Z = -33.2, half = .48
// The side handle and luggage tag extend to .24 m and .16 m from the case centre.
const caseRadius = .29, helperRadius = .25
const ownerGap = .445 // .2453 m packed radius plus about .20 m for the feet

export type Travellers={x:number,z:number,bx:number,bz:number,ba:number,ride:boolean,
  lx:number,lz:number,helper:number,people:number[][]}

export function caseBarrier(X:number,Z:number,half:number,depth=half,yaw=0) {
  const c=Math.cos(yaw),s=Math.sin(yaw)
  const distanceSquared = (x:number,z:number)=>
    Math.max(0,Math.abs(c*(x-X)-s*(z-Z))-half)**2+Math.max(0,Math.abs(s*(x-X)+c*(z-Z))-depth)**2
  const occupied = (x:number,z:number,r:number)=>distanceSquared(x,z) < r*r
  const near = (x:number,z:number)=>distanceSquared(x,z)<=1
  const helperInside = ([x,z]:number[])=>occupied(x,z,helperRadius)

  // The helper can catch up at 4.1 m/s but can only tuck back in at 1.7 m/s.
  // Reserve enough distance to finish the sideways motion before the corner.
  function helperOffset(x:number,z:number,side:number) {
    const room=Math.max(0,Math.sqrt(distanceSquared(x,z))-helperRadius-.001)
    return Math.max(side,-room*1.7/4.1)
  }

  // Offset from the closest point on an oriented rectangle. A hand-off
  // inside the box uses the nearest face as its escape direction.
  function clearance(x:number,z:number,margin:number) {
    const u=c*(x-X)-s*(z-Z), v=s*(x-X)+c*(z-Z)
    const dx=Math.sign(u)*Math.max(0,Math.abs(u)-half)
    const dz=Math.sign(v)*Math.max(0,Math.abs(v)-depth)
    const d=Math.hypot(dx,dz)
    let a=0,b=0
    if(d>0){
      a=dx*(margin/d-1)
      b=dz*(margin/d-1)
    }else if(half-Math.abs(u)<depth-Math.abs(v)){
      a=(u<0 ? -1 : 1)*(half+margin)-u
    }else b=(v<0 ? -1 : 1)*(depth+margin)-v
    return [c*a+s*b,c*b-s*a] as [number,number]
  }

  function caseClearance(x:number,z:number) {
    if (occupied(x,z,caseRadius)) return clearance(x,z,caseRadius+.001)
  }

  // Sliding straight out of the obstacle can leave the case around the owner's ankles.
  // The tangent at the corrected point is outside the entire convex footprint.
  // Slide along that tangent to keep the packed case and the owner's feet apart.
  function caseTargetShift(x:number,z:number,owner:{x:number,z:number}) {
    const shift=caseClearance(x,z)
    if (!shift) return
    const [dx,dz]=shift, rx=x+dx-owner.x, rz=z+dz-owner.z
    if (rx*rx+rz*rz>=ownerGap*ownerGap) return shift
    const d=Math.hypot(dx,dz), tx=-dz/d, tz=dx/d
    const along=rx*tx+rz*tz, normal=rx*tz-rz*tx
    const slide=(along<0 ? -1 : 1)*Math.sqrt(ownerGap*ownerGap-normal*normal)-along
    return [dx+tx*slide,dz+tz*slide]
  }

  // If the hand-off crosses the obstacle, follow its edge instead of teleporting
  // the case to the far side or pinning it against the middle of a flat face.
  function slideAlongEdge(x:number,z:number,tx:number,tz:number,step:number) {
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

  // A hand-off or an about-face can put the next straight-line step inside the
  // owner's feet. Preserve a clear path even while the shelter is unloaded.
  function slideCase(x:number,z:number,tx:number,tz:number,step:number,
                            owner?:{x:number,z:number},active=true) {
    const next=active ? slideAlongEdge(x,z,tx,tz,step) : [x+(tx-x)*step,z+(tz-z)*step]
    if (!owner || Math.hypot(next[0]-owner.x,next[1]-owner.z)>=ownerGap) return next
    const {x:px,z:pz}=owner
    const dx=x-px,dz=z-pz, ux=tx-px,uz=tz-pz, r=Math.hypot(dx,dz)
    // A legacy save may start inside the footprint. Recover radially, using
    // the handle's bearing if there is no previous direction to preserve.
    const from=r>1e-6 ? Math.atan2(dz,dx) : Math.atan2(uz,ux)
    let delta=r>1e-6 ? Math.atan2(dx*uz-dz*ux,dx*ux+dz*uz) : 0
    const byPost=active && near(px,pz)
    if (byPost && r>1e-6) {
      // Relative to the outwards normal, the unwrapped angle difference
      // follows the exposed side of the walker, even when that arc is longer.
      const [nx,nz]=clearance(px,pz,0).map(v=>-v)
      const angle=(u:number,v:number)=>Math.atan2(nx*v-nz*u,nx*u+nz*v)
      delta=angle(ux,uz)-angle(dx,dz)
    }
    // Bound the full step by the law of cosines:
    // d² = (r-R)² + 4rR sin²(turn/2), where R is the foot clearance.
    const distance=step*Math.hypot(tx-x,tz-z), start=Math.max(r,ownerGap)
    const chord2=Math.max(0,distance*distance-(start-ownerGap)**2)
    const limit=2*Math.asin(Math.min(1,Math.sqrt(chord2/(4*start*ownerGap))))
    const a=from+Math.sign(delta)*Math.min(Math.abs(delta),limit)
    const u=px+ownerGap*Math.cos(a), v=pz+ownerGap*Math.sin(a)
    if (!byPost) return [u,v]
    const [sx,sz]=caseTargetShift(u,v,owner) ?? [0,0]
    return [u+sx,v+sz]
  }

  // Older saves may place a passenger, helper, case or parked bike here.
  function inUse(p:Travellers) {
    const {bx,bz,ba}=p
    return occupied(p.x,p.z,p.ride ? .39 : .43) ||
      ((!p.ride || p.helper>=0) && occupied(p.lx,p.lz,caseRadius)) ||
      p.people.some(helperInside) ||
      (near(bx,bz) && (occupied(bx,bz,.39) ||
        occupied(bx+.55*Math.sin(ba),bz-.55*Math.cos(ba),.39) ||
        occupied(bx-.55*Math.sin(ba),bz+.55*Math.cos(ba),.39)))
  }
  return {occupied, near, helperInside, helperOffset, caseClearance, caseTargetShift, slideCase, inUse}
}

export const shelterBarrier=caseBarrier(X,Z,half)
export const {near:nearShelter, helperInside:helperInShelter, helperOffset, caseClearance,
  caseTargetShift, slideCase}=shelterBarrier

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
  return (t:number,p:Travellers & {mode:number})=>{
    if (!pose || !model) return false
    const {x,z,mode} = p
    if (shelterBarrier.inUse(p)) {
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
