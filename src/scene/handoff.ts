import { type Object3D, Vector3 } from 'three'
import { caseClearance, helperInShelter } from './npc'
import { rollCase } from './arrival'

type Level = (x: number, z: number) => number
type Blocked = (x: number, z: number, r: number) => boolean
type Point = { x: number, z: number }
const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.z-b.z)
const smooth = (v: number) => v*v*(3-2*v)
const yawDelta = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
const halfSpan = .046
const place = (p:Point, yaw:number, x:number, z:number) => ({
  x:p.x + x*Math.cos(yaw) + z*Math.sin(yaw),
  z:p.z - x*Math.sin(yaw) + z*Math.cos(yaw),
})

// Try the direct walk first. A short detour around either side of the student
// keeps the volunteer off the stationary case when approached from behind.
function route(start: Point, end: Point, origin: Point, clear: (p:Point)=>boolean) {
  function segment(a: Point, b: Point) {
    const n = Math.max(1,Math.ceil(distance(a,b)/.08))
    for(let i=1;i<=n;i++) {
      const u=i/n
      if(!clear({x:a.x+u*(b.x-a.x),z:a.z+u*(b.z-a.z)})) return false
    }
    return true
  }
  if(!clear(end)) return
  if(segment(start,end)) return [end]
  const nodes = Array.from({length:16}, (_,i) => place(origin,i*Math.PI/8,1.22,0)).filter(clear)
  const via = nodes.filter(p=>segment(start,p))
  const exits = nodes.filter(p=>segment(p,end))
  let best: Point[]|undefined, length=Infinity
  for(const a of via) for(const b of exits) {
    const d=distance(start,a)+distance(a,b)+distance(b,end)
    if(d<length && segment(a,b)) {
      length=d
      best = a===b ? [a,end] : [a,b,end]
    }
  }
  return best
}

// Prefer the original stance. When the footprint is occupied, step forward
// or back along the rail owner's side. Both actors face the grip on +X in
// their own frames. Changing sides needs a matching palm on the other hand.
const stations = [[.912,.4],[.912,.27],[.912,.53],[.976,.36],[.96,.14],[.912,.66]]
export function atHandoffStation(player: Point, heading: number, helper: number[], dynamic=false) {
  return stations.some(([x,z],i)=>{
    if(i && !dynamic) return false
    const goal=place(player,Math.PI-heading,x,z)
    return Math.hypot(helper[0]-goal.x,helper[1]-goal.z)<.002
  })
}

type Phase='walk'|'present'|'share'|'release'|'withdraw'
export type SharedGrip = {
  index:number, player?:Vector3, helper?:Vector3, attention:number,
  phase:Phase, returning:boolean,
}

function attached(node:Object3D, root:Object3D, name:string) {
  if(node?.name!==name) return false
  for(let parent=node.parent; parent; parent=parent.parent) if(parent===root) return true
  return false
}

// The scene owns the two root transforms. The solver never moves the player.
// First walk into reach. Then bring the bar between the two actors and wait
// for the actual palms to settle before releasing the giving hand.
export function beginHandoff(
  index:number, returning:boolean, player:Object3D, helper:Object3D, shell:Object3D,
  grip:Object3D, level:Level, blocked:Blocked, shelter:boolean,
) {
  const origin=player.position.clone(), yaw=player.rotation.y
  const initial=helper.position.clone()
  const clear=(p:Point) => !blocked(p.x,p.z,.25) && !(shelter&&helperInShelter([p.x,p.z])) &&
    distance(p,origin)>=Math.min(.74,distance(initial,origin))-.001 &&
    (returning || distance(p,shell.position)>=Math.min(.49,distance(initial,shell.position))-.001)
  const lead=returning?helper:player, recipient=returning?player:helper
  const givingHand=lead.getObjectByName('PalmGrip'), receivingHand=recipient.getObjectByName('PalmGrip')
  if(!givingHand || !receivingHand || !attached(grip,shell,'RailGrip')) return
  const valid=()=>attached(givingHand,lead,'PalmGrip') && attached(receivingHand,recipient,'PalmGrip') &&
    attached(grip,shell,'RailGrip')
  const goal=yaw+Math.PI
  const free=(p:Point,roof:boolean)=>!blocked(p.x,p.z,.245) && !(roof && caseClearance(p.x,p.z))
  function plan() {
    const choices=stations.map(([x,z],priority)=>{
      const station=place(origin,yaw,x,z)
      return {station,handover:place(origin,yaw,x*.5,z*.5-.093),
        rank:distance(initial,station)<.08 ? -1 : priority}
    }).sort((a,b)=>a.rank-b.rank)
    for(const {station,handover} of choices) {
      if(!clear(station) || Math.abs(level(station.x,station.z)-origin.y)>.085) continue
      const docks=[place(origin,yaw,.414,-.32),place(station,goal,.456,-.134)]
      function arc(onHelper:boolean, amount:number) {
        const parked=docks[Number(onHelper)]
        const bend=(onHelper?-.033:.033)*Math.sin(amount*Math.PI)
        return {
          x:parked.x+(handover.x-parked.x)*amount+Math.cos(yaw)*bend,
          z:parked.z+(handover.z-parked.z)*amount-Math.sin(yaw)*bend,
        }
      }
      // Check both arcs before the release becomes irreversible.
      let open=true
      for(let i=0;i<=10 && open;i++) open=free(arc(false,i/10),shelter) && free(arc(true,i/10),shelter)
      if(!open) continue
      const path=route(initial,station,origin,clear)
      if(path) return {station,path,arc}
    }
  }
  const selected=plan()
  if(!selected) return
  const {station,path,arc}=selected
  const playerTarget=new Vector3(), helperTarget=new Vector3(), v=new Vector3(), axis=new Vector3()
  const hands:SharedGrip={index,attention:0,phase:'walk',returning}
  let phase:Phase='walk'
  let elapsed=0, age=0, settled=0, done=false, failed=false, speed=0
  let committed=false, awaitingPose=false, sharedSince:number|undefined
  const interruptSample=()=>{
    sharedSince=undefined
    awaitingPose=false
  }
  const change=(to:Phase)=>{phase=to;elapsed=0;sharedSince=undefined}
  const source=returning?1:0
  const update=(dt:number, roof:boolean)=>{
    if(failed || done) return
    if(!valid() || !(dt>0) || !Number.isFinite(dt)) {failed=true;return}
    if(awaitingPose || dt>.050001) interruptSample()
    awaitingPose=true
    hands.phase=phase
    age+=dt
    elapsed+=dt
    const pos=helper.position, to=path[0]
    if(age>6 || distance(origin,player.position)>.025 || Math.abs(yawDelta(yaw-player.rotation.y))>.025) {
      failed=true
      return
    }
    speed=0
    if(to) {
      const d=distance(pos,to), step=Math.min(d,dt*Math.min(1.85,.38+distance(pos,station)*4))
      const k=d?step/d:1
      const x=pos.x+(to.x-pos.x)*k, z=pos.z+(to.z-pos.z)*k
      if(blocked(x,z,.25) || (roof&&helperInShelter([x,z]))) {failed=true;return}
      pos.set(x,level(x,z),z)
      speed=step/dt
      if(step===d) path.shift()
    }
    let heading=goal
    if(path.length && distance(pos,station)>.58)
      heading=Math.atan2(path[0].x-pos.x,path[0].z-pos.z)
    const angle=yawDelta(heading-helper.rotation.y)
    helper.rotation.y+=Math.sign(angle)*Math.min(Math.abs(angle),dt*(returning?3.9:5.6))
    const aligned=!path.length && Math.abs(yawDelta(goal-helper.rotation.y))<.003
    let amount=0
    if(phase==='walk') {
      rollCase(shell,lead,shell.position.x,shell.position.z,dt,level,false,roof,false,returning)
      if(aligned) settled+=dt
    } else {
      amount=phase==='present'?smooth(Math.min(1,elapsed/.46)):
        phase==='withdraw'?1-smooth(Math.min(1,elapsed/.46)):1
      const onHelper=phase==='withdraw'?!returning:returning
      const p=arc(onHelper,amount)
      if(!free(p,roof)) {failed=true;return}
      shell.position.set(p.x,level(p.x,p.z),p.z)
      shell.quaternion.copy(player.quaternion)
    }
    hands.attention=phase==='walk'?Math.max(0,1-distance(pos,station)):1
    const both=phase==='share'
    const giver=phase==='walk'||phase==='present'||both
    const taker=both||phase==='release'||phase==='withdraw'
    // The actual straight part spans ±68 mm. Keep the two palm centres
    // 92 mm apart, moving the remaining hand to the centre on departure.
    const target=(actor:Object3D, point:Vector3, side:number) =>
      actor.worldToLocal(grip.localToWorld(point.set(side*halfSpan*amount,0,0)))
    hands.player=(returning?taker:giver)?target(player,playerTarget,-1):undefined
    hands.helper=(returning?giver:taker)?target(helper,helperTarget,1):undefined
  }
  // Return true exactly once, while both hands are still holding the bar.
  // A later animation interruption cannot reverse this ownership change.
  const afterPose=(_dt:number)=>{
    if(failed || done || !awaitingPose) return false
    awaitingPose=false
    if(!valid()) {failed=true;return false}
    const near=(palm:Object3D, offset:number)=>{
      grip.worldToLocal(palm.getWorldPosition(v))
      return Math.hypot(v.x-offset,v.y,v.z)<.009
    }
    const sign=source?1:-1
    if(phase==='walk') {
      if(settled>=.18 && near(givingHand,0)) change('present')
    } else if(phase==='present') {
      if(elapsed>=.46 && near(givingHand,sign*halfSpan)) change('share')
    } else if(phase==='share') {
      axis.set(1,0,0).transformDirection(grip.matrixWorld)
      const holds=(hand:Object3D,offset:number)=>near(hand,offset) && hand.userData.grasped===true &&
        Math.abs(hand.getWorldDirection(v).dot(axis))>.985
      if(holds(givingHand,sign*halfSpan) && holds(receivingHand,-sign*halfSpan)) {
        // A first positive sample establishes an instant, not a full time step.
        sharedSince ??= age
        if(age-sharedSince>=.2-1e-9) {
          committed=true
          change('release')
          return true
        }
      } else sharedSince=undefined
    } else if(phase==='release') {
      if(elapsed>=.19 && near(receivingHand,-sign*halfSpan)) change('withdraw')
    } else if(elapsed>=.46 && near(receivingHand,0)) done=true
    return false
  }
  return {index,returning,hands,update,afterPose,interruptSample,get phase(){return phase},get speed(){return speed},
    get committed(){return committed}, get done(){return done}, get failed(){return failed}}
}
