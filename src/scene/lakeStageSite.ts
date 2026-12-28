import {mix,smooth} from './landform'
import plan from './lakeStage.json'

const {center:[cx,cz],angle,stage,seats,grade,apron,columns,backstage,lamps}=plan
const c=Math.cos(angle),s=Math.sin(angle),turn=2*Math.PI
const [start,end]=seats.angle
const [ox,oy]=seats.center
const between=(x:number,z:number,r:number)=>Math.abs(x-cx)<=r&&Math.abs(z-cz)<=r

// In Blender +Y is west. +u faces the middle aisle, +v follows the screen.
function local(x:number,z:number){
 const n=x-cx,w=cz-z
 return [c*n+s*w,c*w-s*n] as const
}

// The survey resolves neither the level apron nor the rising gallery.
// Keep the shore intact (nearest point 27.06 m) and taper both ends of
// the terrace back into the lawn. The terrain mesh also samples this grade.
export function stageGround(x:number,z:number,terrain:number){
 if(!between(x,z,44))return terrain
 const [u,v]=local(x,z)
 const floor=grade-.06
 const ground=mix(floor,terrain,smooth((Math.hypot(u,v)-22.5)/4.4))
 if(u<6)return ground
 const distance=Math.hypot(u-ox,v-oy)-seats.radius
 const theta=Math.atan2(v-oy,u-ox)
 const edge=Math.max(start-theta,theta-end)*seats.radius
 const depth=seats.tread*seats.count
 const blend=Math.max(-distance,distance-depth,edge)
 const height=floor+seats.rise*Math.min(seats.count,Math.max(0,distance/seats.tread))
 return mix(height,ground,smooth((blend-1.45)/6))
}

// Intersect the chord of the exported polygon, including at a facet join.
// Using the ideal circle instead would put feet on the next step too early.
function radius(x:number,y:number,theta:number,step:number,start=0){
 const mid=start+(Math.floor((theta-start)/step)+.5)*step
 return (x*Math.cos(mid)+y*Math.sin(mid))/Math.cos(step/2)
}

export function stageSurface(x:number,z:number){
 if(!between(x,z,36))return
 const [u,v]=local(x,z)
 const r=radius(u,v,Math.atan2(v,u),turn/stage.segments)
 if(r<=apron){
  if(r>stage.radius)return grade
  const step=1+Math.floor((stage.radius-r)/stage.tread)
  return grade+Math.min(step,stage.count)*stage.rise
 }
 const theta=Math.atan2(v-oy,u-ox)
 if(theta<start||theta>end)return
 const arc=(end-start)/seats.segments
 const d=radius(u-ox,v-oy,theta,arc,start)-seats.radius
 if(d>=0&&d<seats.count*seats.tread)return grade+(1+Math.floor(d/seats.tread))*seats.rise
}

const feet=Array.from({length:3},(_,i)=>{
 const a=(i+.5)*turn/3
 return [columns.radius*Math.cos(a),columns.radius*Math.sin(a)]
})

// Use the half-disc behind the screen, not a bounding box around the canopy.
export function inStageWall(x:number,z:number,r:number,y=0){
 if(!between(x,z,apron+r))return false
 const [u,v]=local(x,z)
 const d=u-backstage.front
 if(y<=backstage.height && d<r+.16 && Math.hypot(Math.min(0,d),v)<backstage.radius+r+.19)return true
 for(const [a,b] of feet)if(Math.hypot(u-a,v-b)<columns.foot+r)return true
 if(y>lamps.height||Math.abs(Math.hypot(u,v)-lamps.radius)>r+.15)return false
 const step=turn/lamps.count
 const a=(Math.floor(Math.atan2(v,u)/step)+.5)*step
 return Math.hypot(u-lamps.radius*Math.cos(a),v-lamps.radius*Math.sin(a))<r+.14
}

let active=0
export function reserveStage(){
 active++
 return ()=>{active--}
}
export function stageBlocked(x:number,z:number,r:number,y:number){
 return active>0&&inStageWall(x,z,r,y)
}
