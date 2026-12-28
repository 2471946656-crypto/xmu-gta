import type {Pad,Road} from './landform'
import plan from './centralAxis.json'

export function axisPads(grade:(x:number,z:number)=>number):Pad[]{
 return Object.entries(plan.plots).map(([key,{bounds,transition}])=>{
  const [l,r,a,b]=bounds
  return {id:'Axis_'+key,bounds:[l,r,a,b],height:grade((l+r)/2,(a+b)/2),transition}
 })
}

export const stoneCrossing:Road={
 name:'芙蓉湖步行',bridge:true,width:5.4,points:plan.bridge.map(([x,z])=>[x,z])
}

export const axisMounted={value:0}
export function axisPaving(c:CanvasRenderingContext2D){
 c.fillStyle='#0000ff'
 // Junhai Haoyun: the arc above the seats and its three access paths.
 c.save()
 c.lineWidth=3.1
 c.strokeStyle='#0000ff'
 for(const points of [
  [[22,-635.4],[33,-624],[38.1,-626.7],[43.2,-617.4],[46.6,-605.4],[47.2,-592.3],[45.5,-581.4]],
  [[76.3,-610.1],[50.4,-605.7],[46.6,-605.4],[38,-605.4]],
  [[38.1,-626.7],[61.1,-646],[68.4,-634.8],[73.2,-625.4],[76.3,-610.1],[77,-588.8],[74.8,-569.3]],
  [[74.8,-569.3],[45.5,-581.4],[39.5,-583.9],[32.9,-566.4],[74.3,-557.2],[74.8,-569.3]],
  [[33,-624],[37.3,-614.3],[40.5,-604.8],[40.7,-592.9],[39.5,-583.9]],
  [[22,-635.4],[49.2,-655.9],[61.1,-646]]
 ]){
  c.beginPath()
  for(const [x,z] of points)c.lineTo(x,z)
  c.stroke()
 }
 c.restore()
 for(const [id,plot] of Object.entries(plan.plots)){
  const [l,r,a,b]=plot.bounds
  if(id==='Statue'||id==='Gate')continue
  for(const [x,w] of [[l,a],[r,a]])c.fillRect(x-4,w,8,b-a)
  for(const z of [a,b])c.fillRect(l,z-4,r-l,8)
  for(const [owner,u,v,left,right] of plan.blocks){
   if(owner!==id)continue
   c.fillRect(+u-7,-Number(right),7,Number(right)-Number(left))
   c.fillRect(+v,-Number(right),6,Number(right)-Number(left))
  }
 }
 for(const [x,w,d,l] of [
  [-285,818,25,60],[-341,804,29,89],[-186,835,35,26],
  [-144,753,12,141],[-153,893,16,64],[14,793,28,153],[-31,724,77,8],
  [-147,724,20,9],[-146,592,13,69],[-133,652,14,38],[-320,537,12,221],
  [-185,551,10,199],[-378,1028,18,89],[-350,945,19,74]
 ])c.fillRect(x,-w-l,d,l)
 // The ceremonial walk points along the surveyed gate and memorial,
 // rather than following the Cartesian axes of the map.
 c.strokeStyle='#0000ff'
 c.lineWidth=46
 c.beginPath()
 c.moveTo(-496,-811.4);c.lineTo(-373.6,-832.1);c.lineTo(-311,-845.5)
 c.stroke()
}
