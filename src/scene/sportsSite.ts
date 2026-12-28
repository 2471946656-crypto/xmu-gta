import plan from './sports.json'
import { elevation } from './terrain'

const LIFT = 3.0
const NORTH_GATE_HALF = 5.6
const RAMP_LEN = 15.0
const RAMP_DROP = 2.25
const RAMP_HALF_W = 1.85
const EAST_STAIRS = (plan as { eastStairs: number[] }).eastStairs ?? [113.7, 162.3]
const PORTALS = (plan as unknown as { portals: [string, number, number, number, number][] }).portals ?? [
  ['P1', 20.0, 166.9, 1, 0.0],
  ['P2', 257.5, 167.0, -1, 1.42],
  ['P3', 18.2, 66.3, 1, 0.24],
  ['P4', 257.0, 29.0, -1, 1.88],
]

// All placements are in metres. The stadium field sits flush at surveyed grade
// (+0.152 m above grass) with raised +3.0 m grandstands around the perimeter.
export const stadium = elevation(144, -37) + .14 + .012
export const courts = elevation(52, -250) + .14
export const sportsMounted = { value: 0 }
export const sportsWalls = plan.walls as [number,number,number,number,number][]

// A save may load before the district decodes. Check the same fixed walls
// in that case instead of trapping the player once the stands have arrived.
export function sportsBlockedOnLoad(x:number,z:number,r:number){
 if(x<16-r||x>260+r||z> -24+r||z< -307-r)return false
 return sportsWalls.some(([l,h,a,b])=>{
  const dx=Math.max(l-x,0,x-h), dz=Math.max(a-z,0,z-b)
  return dx*dx+dz*dz<r*r
 })
}

export function sportsFloor(x:number,z:number){
 if(!sportsMounted.value||x<15||x>262)return
 const w=-z
 if(w>=216&&w<=305&&((x>=26&&x<=120)||(x>=155&&x<=225)))return courts+.035
 // Four descending underground parking ramps at OSM corners (P1-P4), seated at terrain grade.
 for(const [,mx,my,dx,mz=0] of PORTALS){
  if(Math.abs(w-my)<=RAMP_HALF_W+.05){
   const dist=(x-mx)*dx
   if(dist>=-2.0&&dist<=RAMP_LEN){
    return stadium+mz-RAMP_DROP*Math.max(0,Math.min(RAMP_LEN,dist))/RAMP_LEN
   }
  }
 }
 // Exterior east access stairs climbing from Z = 0 up to the +3.0 m concourse.
 if(w>=34&&w<=42){
  for(const cx of EAST_STAIRS){
   if(Math.abs(x-cx)<=2.7){
    return stadium+.15*Math.min(20,1+Math.floor((w-34)*2.5+1e-8))
   }
  }
 }
 // North Entrance Portal flush walk-in apron straight onto the red track.
 if(x>=230.5&&x<=247.5&&Math.abs(w-112)<=NORTH_GATE_HALF+.4)return stadium
 // Raised east concourse deck (+3.0 m) & inner 20-step descent to the field (0.0 m).
 if(x>=89.4&&x<=186.6&&w>=42&&w<=62){
  if(w<52)return stadium+LIFT
  if(w<60)return stadium+LIFT-.15*Math.min(20,1+Math.floor((w-52)*2.5+1e-8))
  return stadium
 }
 if(w<42||w>172)return
 const dx=Math.max(0,Math.abs(x-138)-42.195)
 let r=Math.hypot(dx,w-112)
 // The 120 straight chords of each curved riser sit up to 5 mm inside
 // the ideal circle. Only test the nearest chord in that narrow strip.
 if(dx>0&&r>50.99&&r<59.11){
  const edge=51+.9*Math.round((r-51)/.9)
  if(r<edge&&r>edge-.006){
   const start=Math.asin(6.405/edge)
   const step=(Math.PI-start)/120
   const angle=Math.atan2(dx,112-w)-start
   const mid=(Math.floor(angle/step)+.5)*step
   if(angle>=0&&r*Math.cos(angle-mid)>=edge*Math.cos(step*.5))r=edge
  }
 }
 if(r<51)return stadium
 if(r<=60){
  // Skip the open North Entrance Portal wedge.
  if(x>220&&Math.abs(w-112)<NORTH_GATE_HALF)return stadium
  return stadium+.3*(Math.min(9,Math.floor((r-51)/.9+1e-8))+1)
 }
}

// The stadium field is flush with campus grade (no sunken bowl).
// Cut grass strictly beneath the solid stadium footprint (eliminates far-range
// depth fighting under the red track) and over the four P1-P4 garage ramps.
const portalCuts = PORTALS.map(([, mx, my, dx]) => {
  const lo = Math.min(mx, mx + dx * RAMP_LEN)
  const hi = Math.max(mx, mx + dx * RAMP_LEN)
  return `(ground.x > ${(lo - 0.1).toFixed(2)} && ground.x < ${(hi + 0.1).toFixed(2)} && abs(ground.y + ${my.toFixed(2)}) < ${(RAMP_HALF_W + 0.05).toFixed(2)})`
}).join(' || ')

const ovalCut = `(length(vec2(max(0., abs(ground.x - 138.) - 42.195), ground.y + 112.)) < 59.8 && ground.y < -51.8)`
const apronCut = `(ground.x > 89.6 && ground.x < 186.4 && ground.y > -52.2 && ground.y < -42.2)`
const northApronCut = `(ground.x > 230.6 && ground.x < 247.4 && abs(ground.y + 112.) < 6.8)`

export const sportsCut = `
 if (sportsReady > 0.0 && (${ovalCut} || ${apronCut} || ${northApronCut} || ${portalCuts})) discard;
`
