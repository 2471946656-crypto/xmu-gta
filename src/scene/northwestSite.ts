import plan from './northwest.json'
import {boxueBenches,boxueWalls} from './boxueSite'
import type { Pad } from './landform'

// The two curved ends and the straight share a datum. The H towers have
// built-up terraces, so their pads describe the lower footway.
export function northwestPads(grade:(x:number,z:number)=>number):Pad[]{
 return Object.entries(plan.pads).map(([key,[l,r,a,b]])=>({
  // Keep all four corners of every one-metre terrain cell under the
  // authored footprint level. Derive the datum from the survey centre.
  id:'NW_'+key,bounds:[Math.floor(l),Math.ceil(r),Math.floor(a),Math.ceil(b)],
  // X1 has only 16 m to the next district's rigid CAN foundation.
  transition:key==='X1'?16:32,sharedGrade:true,
  height:key==='Track'||key.startsWith('Turn')?grade(185,-1736):grade((l+r)/2,(a+b)/2)
 }))
}

// Preserve the surveyed orientation of the hillside courtyards. Index
// each footprint once, then toggle the whole index during stream handoff.
type Wall={x:number,z:number,w:number,d:number,c:number,s:number,h:number}
const cells=new Map<number,Wall[]>()
const cell=(v:number)=>Math.floor(v/12)
export const diningPortal={x:-6,z:-1703,width:5.16,height:3.72}
// The closed entrance projects from the restaurant, under the open canopy.
const entry=[diningPortal.x+.5,diningPortal.z,1,diningPortal.width,0,diningPortal.height]
for(const [x,z,width,depth,angle,h] of [...plan.walls,entry,...boxueWalls]){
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

// Short paths use the game's north/west metre grid, as in the building
// generator. Follow the OSM service alleys, offsetting their centrelines
// where the linked bay widths or level terraces have changed the gap.
type Walk=[number,number][]
const lanes:Walk[]=[
 // Yingxue, Boxue and Lingyun. The south bend clears the end of B6.
 [[367,1186],[382,1186]],[[382,1239],[571,1239]],
 [[382,1162],[569,1162]],[[475,1239],[474,1086],[523,1086],[523,1239]],
 [[432,1162],[432,1239]],
 [[337,1311],[352,1311],[384,1326],[572,1326]],
 [[353,1423],[389,1423],[389,1410],[573,1410]],
 [[410,1455],[573,1455]],[[410,1519],[483,1519],[507,1514],[574,1514]],
 // Guoguang and Duxing. Approach the raised H blocks from both
 // stair landings, without taking a shortcut across the retaining walls.
 [[299,1363],[303,1382],[340,1414],[340,1430],[410,1430]],
 [[78,1575],[407,1575]],[[78,1674],[329,1674],[338,1670]],
 [[193,1436],[193,1674]],[[410,1430],[407,1575],[407,1668],[417,1670]],
 [[467,1519],[467,1644],[455,1656],[407,1658]],
 [[467,1543],[507,1543]],[[521,1597.5],[550,1597.5]],
 [[557,1543],[572,1543]],
 // Fengting. Preserve the turn under the restaurant canopy.
 [[-73,1570],[0,1570],[0,1554],[35,1554]],
 [[-73,1654],[79,1654]],[[0,1570],[0,1654]],[[35,1554],[35,1654]],
 [[-20,1654],[-20,-diningPortal.z],[diningPortal.x-3,-diningPortal.z]],
 [[19,1733],[19,1773]],[[48,1703],[79,1703]],
 // Hillside courtyard entrances. Follow the outside of the angled
 // wings rather than joining their centres through the enclosed ends.
 [[-155,1799],[-79,1792],[-22,1786],[32,1789]],
 [[-79,1792],[-71,1770]],[[-22,1786],[-16,1768]],[[32,1789],[35,1778]],
 [[161,1810],[165,1827],[171,1831],[194,1825],[216,1822],[225,1831],
  [232,1855],[242,1861],[296,1882],[301,1892],[294,1914],[281,1933],
  [265,1936],[200,1911],[192,1913],[185,1920],[177,1953],[171,1958],
  [158,1965],[111,1985],[93,1990],[79,2007],[49,2020]]
]

// The first entry is the shared lane in front of each row, followed
// by the alley ends and the buildings served by that lane.
const rows:[number,number,number,string[]][]=[
 [382,1162,1326,['X3','B1']],[388,1326,1410,['B7']],[353,1311,1423,['B6']],
 [424,1239,1410,['B2','B8']],[463,1239,1455,['B3','B9','L1']],
 [498,1239,1455,['B4','B10','L2']],[533,1239,1455,['B5','B11','L3']],
 [422,1455,1519,['L4']],[457,1455,1519,['L5']],
 [497,1455,1519,['L6']],[533,1455,1514,['L7']],
 [266,1394,1674,['G1','G3','G8']],[300,1430,1674,['G2','G4','G9']],
 [340,1430,1670,['G5','G6','G10']],[374,1430,1668,['G7','G11']],
 [87,1456,1674,['D1','D6']],[122,1478,1674,['D2','D7']],
 [156,1478,1674,['D3','D8']],[229,1463,1674,['D5','D10']],
 [-73,1570,1654,['F1']],[-38,1570,1654,['F2']]
]

function connections(){
 const front=new Map<string,number>()
 const links:Walk[]=[
  [[354,1265.5],[382,1265.5]],[[338,1670],[374,1668],[407,1668]],
  [[266,1430],[340,1430]],[[87,1478],[193,1478]],[[193,1463],[266,1463]],
  [[407,1551],[412,1551]],[[462,1551],[467,1551]],
  // The east G13 ramp angles away from the higher G14 terrace.
  [[407,1624],[412,1624]],[[462,1624],[467,1627]],
  [[467,1597.5],[471,1597.5]],
  [[266,1674],[286,1720],[305,1735],[328,1744]],
  [[-155,1799],[-155,1813]],[[-107,1795],[-107,1800]],
  [[-48,1789],[-48,1791]],[[7,1788],[7,1796]],
  [[196,1825],[196,1831]],[[224,1921],[231,1915]],
  [[301,1892],[310,1892]],[[281,1933],[284,1934]],
  [[265,1936],[265,1943]],[[180,1941],[191,1941]],
  [[148,1969],[148,1961]],[[100,1989],[100,1983]],[[53,2018],[53,2014]]
 ]
 for(const [x,start,end,keys] of rows){
  links.push([[x,start],[x,end]])
  for(const key of keys)front.set(key,x)
 }
 for(const [x,...keys] of [[475,'X1','X5'],[523,'X2','X6'],[432,'X4'],
   [193,'D4','D9'],[0,'F3'],[35,'F4']] as const){
  for(const key of keys)front.set(key,x)
 }
 for(const [key,x,z] of plan.doors){
  const lane=front.get(String(key))
  if(lane!==undefined)links.push([[lane,-Number(z)],[Number(x)-1.5,-Number(z)]])
 }
 return links
}

export function drawNorthwestPaths(c:CanvasRenderingContext2D){
 c.save()
 // Keep the blue walk mask. Tag the same coverage in spare alpha so
 // only these slabs receive joints. Later opaque roads replace the tag.
 function tag(draw:()=>void){
  draw()
  c.save()
  c.globalCompositeOperation='destination-out'
  c.globalAlpha=.5
  draw()
  c.restore()
 }
 c.fillStyle=c.strokeStyle='#0000e9'
 c.beginPath()
 for(const [key,[l,r,a,b]] of Object.entries(plan.pads)){
  if(key.startsWith('Turn')||key==='Track')continue
  c.rect(l-1,a,r-l+2,b-a)
 }
 for(const [x,z,s] of boxueBenches)c.rect(x-1.3,z-(s>0?2:.65),2.6,2.65)
 tag(()=>c.fill())
 c.lineCap=c.lineJoin='round'
 function paint(paths:Walk[],width:number){
  c.lineWidth=width
  c.beginPath()
  for(const [[x,w],...steps] of paths){
   c.moveTo(x,-w)
   for(const [u,v] of steps)c.lineTo(u,-v)
  }
  tag(()=>c.stroke())
 }
 paint(lanes,4.7)
 paint(connections(),3.2)
 c.restore()
}

// The stone and the player both follow the tessellated ground. Fade the
// narrow joints and per-tile variation before they alias at grazing angles.
export const northwestPaving=`
 {
  vec2 tile=ground/vec2(1.20,.80);
  vec2 aa=max(fwidth(tile),vec2(.001));
  float cover=2.*(1.-planPixel.a);
  float edge=clamp(fwidth(cover)*.55,.022,.46);
  if(cover>.002&&path.b>.002){
   float detail=1.-smoothstep(.08,.46,max(aa.x,aa.y));
   vec2 seam=abs(fract(tile+.5)-.5);
   vec2 joint=1.-smoothstep(vec2(.006,.009)-aa*.5,vec2(.006,.009)+aa*.5,seam);
   float hash=fract(52.982*fract(dot(floor(tile),vec2(.06711,.005837))));
   vec3 slab=vec3(.39,.367,.331)*(.86+.55*tar.r);
   slab*=1.+detail*(.095*(hash-.5)-.43*max(joint.x,joint.y));
   float trim=smoothstep(.48-edge,.48+edge,cover)-smoothstep(.8-edge,.8+edge,cover);
   slab=mix(slab,vec3(.17,.152,.136),trim*detail);
   shoulder=mix(shoulder,slab,smoothstep(.48-edge,.48+edge,cover));
  }
 }
`
