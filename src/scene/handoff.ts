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

// Recover the brief side-by-side stance from an existing save without
// adding transient animation state to the save schema.
export function atHandoffStation(player: Point, heading: number, helper: number[]) {
  const goal=place(player,Math.PI-heading,.912,.40)
  return Math.hypot(helper[0]-goal.x,helper[1]-goal.z)<.002
}

export type SharedGrip = { index:number, player?:Vector3, helper?:Vector3, attention:number }

// The scene owns the two root transforms. The solver never moves the player.
// First walk into reach. Then bring the bar between the two actors and wait
// for the actual palms to settle before releasing the giving hand.
export function beginHandoff(
  index:number, returning:boolean, player:Object3D, helper:Object3D, shell:Object3D,
  grip:Object3D, level:Level, blocked:Blocked, shelter:boolean,
) {
  const origin=player.position.clone(), yaw=player.rotation.y
  const station=place(origin,yaw,.912,.40)
  const handover=place(origin,yaw,.456,.107)
  const initial=helper.position.clone()
  const clear=(p:Point) => !blocked(p.x,p.z,.25) && !(shelter&&helperInShelter([p.x,p.z])) &&
    distance(p,origin)>=Math.min(.74,distance(initial,origin))-.001 &&
    (returning || distance(p,shell.position)>=Math.min(.49,distance(initial,shell.position))-.001)
  const path=route(initial,station,origin,clear)
  if(!path || Math.abs(level(station.x,station.z)-origin.y)>.085 ||
    blocked(handover.x,handover.z,.245) || (shelter&&caseClearance(handover.x,handover.z))) return
  const lead=returning?helper:player, recipient=returning?player:helper
  const givingHand=lead.getObjectByName('PalmGrip'), receivingHand=recipient.getObjectByName('PalmGrip')
  if(!givingHand || !receivingHand) return
  const playerTarget=new Vector3(),helperTarget=new Vector3(),v=new Vector3()
  const hands:SharedGrip={index,attention:0}
  let phase:'walk'|'present'|'share'|'release'|'withdraw'='walk'
  let elapsed=0, age=0, contact=0, settled=0, done=false, failed=false, speed=0
  const change=(to:typeof phase)=>{phase=to;elapsed=0;contact=0}
  const source=returning?1:0
  const update=(dt:number, roof:boolean)=>{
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
    const goal=yaw+Math.PI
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
      // Each arc keeps the wheel housing outside the standing footprint.
      const parked=onHelper?place(station,goal,.456,-.134):place(origin,yaw,.414,-.32)
      const bend=(onHelper?-.033:.033)*Math.sin(amount*Math.PI)
      const x=parked.x+(handover.x-parked.x)*amount+Math.cos(yaw)*bend
      const z=parked.z+(handover.z-parked.z)*amount-Math.sin(yaw)*bend
      if(blocked(x,z,.245)||(roof&&caseClearance(x,z))) {failed=true;return}
      shell.position.set(x,level(x,z),z)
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
  const afterPose=(dt:number)=>{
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
      contact=near(givingHand,sign*halfSpan)&&near(receivingHand,-sign*halfSpan)?contact+dt:0
      if(contact>=.20) change('release')
    } else if(phase==='release') {
      if(elapsed>=.19 && near(receivingHand,-sign*halfSpan)) change('withdraw')
    } else if(elapsed>=.46 && near(receivingHand,0)) done=true
  }
  return {index,returning,hands,update,afterPose,get phase(){return phase},get speed(){return speed},
    get done(){return done}, get failed(){return failed}}
}
