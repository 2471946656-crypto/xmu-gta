import plan from './northwest.json'
import type { Pad } from './landform'

// The two curved ends and the straight share a datum. The H towers have
// built-up terraces, so their pads describe the lower footway.
export function northwestPads(grade:(x:number,z:number)=>number):Pad[]{
 return Object.entries(plan.pads).map(([key,[l,r,a,b,t]])=>({
  // Keep all four corners of every one-metre terrain cell under the
  // authored footprint level. Derive the datum from the survey centre.
  id:'NW_'+key,bounds:[Math.floor(l),Math.ceil(r),Math.floor(a),Math.ceil(b)],
  // Leave the original road clearance at Guoguang 14's north corner.
  transition:key==='G14'?t-(a-Math.floor(a)):t,
  height:key==='Track'||key.startsWith('Turn')?grade(185,-1736):grade((l+r)/2,(a+b)/2)
 }))
}

// Preserve the surveyed orientation of the hillside courtyards. Index
// each footprint once, then toggle the whole index during stream handoff.
type Wall={x:number,z:number,w:number,d:number,c:number,s:number,h:number}
const cells=new Map<number,Wall[]>()
const cell=(v:number)=>Math.floor(v/12)
for(const [x,z,width,depth,angle,h] of plan.walls){
 const c=Math.cos(angle),s=Math.sin(angle),w=width/2,d=depth/2
 const dx=Math.abs(c*w)+Math.abs(s*d),dz=Math.abs(s*w)+Math.abs(c*d)
 const wall={x,z,w,d,c,s,h}
 for(let i=cell(x-dx);i<=cell(x+dx);i++)for(let j=cell(z-dz);j<=cell(z+dz);j++){
  const id=i*4096+j
  if(!cells.has(id))cells.set(id,[])
  cells.get(id)!.push(wall)
 }
}
let active=0
export function reserveNorthwest(){
 active++
 return ()=>{active--}
}
export function northwestBlocked(x:number,z:number,r:number,above=0,restore=false){
 if((!active&&!restore)||x< -170-r||x>563+r||z> -1082+r||z< -2025-r)return false
 for(let i=cell(x-r);i<=cell(x+r);i++)for(let j=cell(z-r);j<=cell(z+r);j++){
  const candidates=cells.get(i*4096+j)
  if(!candidates)continue
  for(const q of candidates){
   if(above>q.h)continue
   const u=x-q.x,v=z-q.z
   const a=Math.max(0,Math.abs(u*q.c-v*q.s)-q.w)
   const b=Math.max(0,Math.abs(u*q.s+v*q.c)-q.d)
   if(a*a+b*b<r*r)return true
  }
 }
 return false
}

export function drawNorthwestPaths(c:CanvasRenderingContext2D){
 c.save()
 c.fillStyle=c.strokeStyle='#0000e9'
 for(const [key,[l,r,a,b]] of Object.entries(plan.pads)){
  if(key.startsWith('Turn')||key==='Track')continue
  c.fillRect(l-1,a,r-l+2,b-a)
 }
 // Walks between dormitory rows and the arcade stairs. Their surface
 // follows the same terrain grid on both sides of each grade break.
 c.lineCap='round'
 c.lineWidth=4.7
 for(const path of [
  [[382,1100],[382,1239],[564,1239]],[[384,1326],[567,1326]],
  [[364,1420],[392,1420],[392,1410],[564,1410]],
  [[80,1575],[406,1575],[406,1588],[468,1588],[468,1544],[563,1514]],
  [[403,1624],[468,1624],[468,1597.5],[524,1597.5]],
  [[-68,1570],[78,1570]], [[-63,1653],[79,1653]],
  [[80,1676],[268,1676],[268,1735],[305,1735]],
  [[-151,1830],[-84,1815],[17,1816],[123,1806]],
  [[58,1995],[97,1967],[150,1942],[215,1912],[317,1879]]
 ]){
  c.beginPath()
  for(const [x,w] of path)c.lineTo(x,-w)
  c.stroke()
 }
 c.restore()
}
