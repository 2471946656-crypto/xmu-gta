import * as T from 'three'
import {sheet} from './engine'
import plan from './jingxianSouth.json'

// Both inherited plantings are on a rigid parcel. Keep the new sprigs on
// that parcel too, under its streamed parent and its existing canopy.
function canopy(root:T.Group,id:keyof typeof plan.beds){
 const {x,west}=plan.beds[id]
 const layers=3,fan=13
 const leaves=new T.InstancedMesh(new T.PlaneGeometry(1,1),
  new T.MeshLambertMaterial({map:sheet('kit-foliage-camphor'),side:T.DoubleSide,alphaTest:.46}),
  west.length*layers*fan)
 leaves.name=id+'_Camphor'
 leaves.receiveShadow=true
 let i=0
 for(const w of west)for(let tier=0;tier<layers;tier++)for(let j=0;j<fan;j++){
  const a=j*2*Math.PI/fan+tier*1.87+w
  const l=.92+.29*Math.cos(j*7.1+w)
  const r=tier===2?.54:1.025
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(-.13-.18*tier,a,.42*Math.cos(j+2*w),'YXZ'))
  m.scale(new T.Vector3(l,l,1))
  m.setPosition(x+Math.sin(a)*r,2.88+tier*.6+.17*Math.sin(j*3.7),-w+Math.cos(a)*(r+.34))
  leaves.setMatrixAt(i,m)
  leaves.setColorAt(i++,new T.Color().setRGB(.89+tier*.16,.69+tier*.17,.46+tier*.12))
 }
 root.add(leaves)
}

function archivolts(root:T.Group){
 // Module schedule and end pier allowance from campus.py north().
 const modules=[5.78,5.78,5.78,10.05,5.78,5.78,7.98,7.98,7.98,5.78,5.78,10.05,5.78,5.78,5.78]
 const k=(103-2*.58)/modules.reduce((sum,w)=>sum+w,0)
 const trim:{m:T.Matrix4,c:T.Color}[]=[]
 function box(d:number,west:number,h:number,t:number,w:number,dy:number,color:number,rotation=0){
  const m=new T.Matrix4().makeRotationX(rotation).scale(new T.Vector3(t,dy,w))
  m.setPosition(-33+d,h+.14,-west)
  trim.push({m,c:new T.Color(color)})
 }
 let edge=36+.58
 for(const bay of modules){
  const span=bay*k-1.19,x=edge+bay*k*.5
  edge+=bay*k
  if(bay===10.05){
   const half=(span-2.25)*.5+.56
   for(const s of [-1,1]){
    for(const t of [-1,1])box(.257,x+half*s+t*.202,2.59,.029,.023,2.7,0xb79654)
    for(const h of [1.24,3.94])box(.26,x+half*s,h,.036,.43,.034,0xc9ad67)
   }
   // Ribbed timber lining runs inside the recess above the door lights.
   for(let j=0;j<10;j++)box(-.18-.236*j,x,5.285,.102,span-2.26,.083,0x88604a)
   for(const h of [6.26,9.975,13.655,17.365])box(.21,x,h,.41,span-1.35,.109,0x88796b)
   continue
  }
  const r=span/2+.032,y=bay===7.98?2.342:2.85
  for(let j=0;j<21;j++){
   const a=Math.PI*(j+.5)/21,keystone=j===10
   const shade=[0xc8b7a1,0xd4c8b6,0xb3aa9b,0xd8cdbc][j%4]
   box(keystone?.134:.094,x-r*Math.cos(a),y+r*Math.sin(a),keystone?.196:.107,
       r*.145,keystone?.42:.184,keystone?0xb48c63:shade,Math.PI/2-a)
  }
  for(const s of [-1,1])box(.105,x+s*r,y-.04,.182,.38,.125,0xd9c7af)
  for(const h of [9.05,13.22,17.39]){
   box(.136,x,h,.35,span+.09,.128,0xccbea6)
   box(.222,x,h-.072,.125,span-.05,.041,0x7e6454)
  }
 }
 const geometry=new T.BoxGeometry()
 const bands=new T.InstancedMesh(geometry,new T.MeshStandardMaterial({roughness:.78}),trim.length)
 bands.name='E05_StoneRings'
 trim.forEach(({m,c},i)=>{bands.setMatrixAt(i,m);bands.setColorAt(i,c)})
 bands.receiveShadow=true
 root.add(bands)
}

export function dressJingxian(plots:Map<string,T.Group>){
 for(const id of ['E05','HMA'] as const){
  const root=plots.get(id)
  if(!root)continue
  if(id==='E05')archivolts(root)
  canopy(root,id)
 }
}
