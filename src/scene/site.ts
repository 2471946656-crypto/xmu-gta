// Metropolitan survey. Origin projects to the middle arch. One world unit = one metre.
import {gradeAt} from './terrain'
import {land,campusLimit,roadGrade} from './xiangan'
import {mix,smooth} from './landform'
import {clamp,lerp,ramp} from './engine'

export const plan={
 entrance:{x:10.84,z:0},spawn:{x:10.84,z:26.35},
 desk:{x:11.35,z:-37},bike:{x:10.82,z:-71.6},ring:{x:0,z:-332},
 roadHalfWidth:6.18,sidewalk:13.8,building:{x:-35,z:-30}
}
// Top heights matter to the trailing camera. A kerbstone and a wall of a building should not block it equally.
export type Wall={l:number;r:number;a:number;b:number;height:number;tag:string}
export const walls:Wall[]=[]
const cells=new Map<number,Wall[]>(),cell=8
export function bounds(l:number,r:number,a:number,b:number,height=6,tag='建筑'){
 const q={l,r,a,b,height,tag};walls.push(q)
 for(let i=Math.floor(l/cell);i<=Math.floor(r/cell);i++){
  for(let j=Math.floor(a/cell);j<=Math.floor(b/cell);j++){
   const k=1000*i+j
   let c=cells.get(k);if(!c){c=[];cells.set(k,c)}
   c.push(q)
  }
 }
}
export function solid(x:number,z:number,w:number,d:number,height=6,tag='设施'){bounds(x-w*.5,x+w*.5,z-d*.5,z+d*.5,height,tag)}
export function obstacle(x:number,z:number,r:number,y=0,checkLimit=true){
 if(checkLimit){
  const limit=campusLimit(x,z,r)
  if(limit)return limit
 }
 for(let i=Math.floor((x-r)/cell);i<=Math.floor((x+r)/cell);i++)for(let j=Math.floor((z-r)/cell);j<=Math.floor((z+r)/cell);j++){
  const c=cells.get(i*1000+j)
  if(!c)continue
  for(let k=0;k<c.length;k++){
   const q=c[k];if(q.height<y)continue
   let u=x-clamp(x,q.l,q.r),v=z-clamp(z,q.a,q.b)
   if(u*u+v*v<r*r)return q.tag
  }
 }
 return ''
}
export function clearLine(x:number,z:number,X:number,Z:number,r:number,y=0){
 let n=Math.ceil(Math.hypot(x-X,z-Z)/.22)
 for(let i=1;i<=n;i++)if(obstacle(lerp(x,X,i/n),lerp(z,Z,i/n),r,y,false))return false
 return true
}
export const roadJunctions=[-12,-81,-152,-235,-332]
// Signed distance along the walking path from an opening. Eastern transverse lane,
// the two southern service drives and the roundabout do not share the same width.
export function junction(side:number,z:number){
 return Math.min(Math.abs(z+12)-3.85,side<0?Math.min(Math.abs(z+81)-3.7,Math.abs(z+152)-4.6):Math.abs(z+235)-5,Math.abs(z+332)-12.2,31-z)
}
export function roadEdge(s:number,z:number){
 let base=plan.roadHalfWidth
 if(z>=-4&&z<30)base+=1.48*ramp((z+4)/10)+1.17*ramp((z-16)/12)**2
 const j=junction(s,z)
 return base+(j>0?Math.max(0,2.2-j)**2*.42:0)
}
export function section(s:number,z:number){
 const j=junction(s,z)
 const top=ramp(j/2.4)
 return {edge:roadEdge(s,z),top}
}
function crossfall(x:number,z:number){
 const ax=Math.abs(x),e=roadEdge(x,z),j=junction(x,z)
 let flat=ramp(j/2.4)
 const crown=.047*(1-ramp(ax/e))*ramp(j/3.1)
 if(ax<=e)return crown
 if(j<=0)return 0
 // Broken curb face in front of the gate and at crossings.
 const access=Math.max(ramp(1-Math.abs(z-16)/3),ramp(1-Math.abs(z+53)/3))
 const gutter=ramp((ax-e)/.085)*(.14-.123*access)
 return flat*(gutter+.123*access*ramp((ax-e)/1.75))
}
export function gateSolids(){
 for(const s of [-1,1]){
  solid(6.83*s,0,4.59,2.21,13,'拱门墙体')
  solid(13.77*s,0,2.5,2.2,10,'侧门墙体')
  for(const x of [6.01,8.26,13.98]){
   solid(x*s,0,2.23,5.07,2.33,'柱脚')
   solid(x*s,0,1.48,4.32,x>12?10:13,'门柱')
  }
  solid(s*24.18,0,10.62,8.69,5,'门卫室')
 }
 solid(0,-332,10.55,10.55,1.01,'环岛')
}
// Keep the hand-built kerbs and tactile paving at full detail. Fade their
// cross-section into the survey at the two verges and the roundabout.
function streetHeight(x:number,z:number){
 const t=smooth(Math.max((Math.abs(x)-13.8)/18.2,(-316-z)/4))
 const y=gradeAt(z)+crossfall(x,z)
 const side=t?mix(y,land.height(x,z)*smooth((29-z)/24),t):y
 return mix(side,0,(1-t)*smooth((z-25)/4))
}
const streetInset=(x:number,z:number)=>Math.min(32-Math.abs(x),320+z,29-z)
const cityInset=(x:number,z:number)=>Math.min(150-Math.abs(x),z-29,69-z)
export function terrainFloor(x:number,z:number){
 const inset=streetInset(x,z)
 if(inset>=0)return streetHeight(x,z)-.24*smooth(inset/2)-.015
 const city=cityInset(x,z)
 if(city>=0)return -.025
 const y=land.height(x,z,true)
 return city<=-24?y:y*smooth(-city/24)
}
let sample=terrainFloor
export function setTerrainSampler(fn:typeof sample){sample=fn}
export function level(x:number,z:number){
 if(streetInset(x,z)>=0)return streetHeight(x,z)
 if(cityInset(x,z)>=0)return 0
 if(land.onBridge(x,z))return roadGrade(x,z)+.003
 return sample(x,z)
}
