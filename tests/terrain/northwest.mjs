import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { Raycaster, Vector3, PerspectiveCamera } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

const server=await createServer({
 configFile:false,server:{middlewareMode:true,hmr:false,watch:null},
 optimizeDeps:{noDiscovery:true},
 plugins:[{name:'northwest-test',load(id){
  if(id.endsWith('/src/scene/engine.ts'))return `
   import {MathUtils,Scene,Texture} from 'three'
   export const {clamp,lerp}=MathUtils,ramp=x=>clamp(x,0,1)
   export const world=new Scene(),cam={},renderer={compileAsync:async()=>{}},loader={},normalSurfaces={},prepare=x=>x
   export const glow=()=>{},sheet=()=>new Texture(),texture=()=>new Texture(),wetness={},darkness={}
  `
 }}]
})
try{
 const load=name=>server.ssrLoadModule('/src/scene/'+name+'.ts')
 const {world,loader}=await load('engine')
 const {level,obstacle,walls}=await load('site')
 const {streamCampus,districts}=await load('campus')
 const {northwestDistrict}=await load('northwest')
 const {northwestBlocked}=await load('northwestSite')
 const {xiangan,land}=await load('xiangan')
 const {createLandform}=await load('landform')
 // Two overlapping skirts straddle the negative 48 m cell boundaries.
 // Halfway down each skirt the two 50% blends must keep their order.
 const a={id:'A',bounds:[-53,-50,-50,-40],height:5,transition:4}
 const b={id:'B',bounds:[-46,-40,-50,-40],height:9,transition:4}
 for(const [order,expected] of [[[a,b],6],[[b,a],5]]){
  const sample=createLandform({...xiangan,relief:()=>1,roadGrade:()=>1,
   waters:[],roads:[],pads:order})
  assert.equal(sample.height(-48,-48),expected,'preserve terrace blend order')
  assert.equal(sample.height(-57,-48),1)
  assert.equal(sample.height(-51,-47),5)
 }
 const {default:plan}=await server.ssrLoadModule('/src/scene/northwest.json')
 const pads=xiangan.pads.filter(p=>p.id.startsWith('NW_'))
 assert.equal(pads.length,71)
 for(const [prefix,count] of Object.entries({X:6,B:11,L:7,G:15,D:10,F:4,Z:4,Y:9})){
  for(let i=1;i<=count;i++)assert.ok(plan.pads[prefix+i],prefix+i)
 }
 assert.equal(plan.towers.length,4)
 const base=createLandform({...xiangan,pads:xiangan.pads.filter(p=>!p.id.startsWith('NW_'))})
 let roadSamples=0,maxChange=0
 for(const {points,width} of xiangan.roads){
  for(let i=1;i<points.length;i++){
   const [x,z]=points[i-1],[u,v]=points[i]
   if(Math.min(z,v)>-1060||Math.max(x,u)<-180||Math.min(x,u)>580)continue
   const d=Math.hypot(x-u,z-v),n=Math.ceil(d*2)
   for(let j=0;j<=n;j++)for(let t=-width/2;t<=width/2;t+=.5){
    const a=x+j/n*(u-x)+t*(v-z)/d,b=z+j/n*(v-z)-t*(u-x)/d
    maxChange=Math.max(maxChange,Math.abs(land.height(a,b)-base.height(a,b)))
    roadSamples++
   }
  }
 }
 assert.ok(roadSamples>20000&&maxChange<.001,'road height changed '+maxChange)
 const near=(a,b,e,label)=>assert.ok(Math.abs(a-b)<e,label+' '+a+' vs '+b)
 // Every vertex supporting the original fractional footprint must
 // sit at its datum, including the outer rows used for interpolation.
 let lattice=0
 for(const pad of pads){
  const [l,r,a,b]=plan.pads[pad.id.slice(3)]
  for(let x=Math.floor(l);x<=Math.ceil(r);x++)for(let z=Math.floor(a);z<=Math.ceil(b);z++){
   near(Math.fround(land.height(x,z,true)),pad.height,.001,pad.id+' at '+x+','+z)
   lattice++
  }
 }
 // Verify every corner of every rotated pillar, not just its centre.
 let corners=0
 for(const [x,z,w,d,angle] of plan.walls){
  assert.ok(northwestBlocked(x,z,.2,0,true))
  for(const u of [-w/2,w/2])for(const v of [-d/2,d/2]){
   const a=x+u*Math.cos(angle)-v*Math.sin(angle),b=z-u*Math.sin(angle)-v*Math.cos(angle)
   const p=pads.find(({bounds:[l,r,s,t]})=>a>=l-.001&&a<=r+.001&&b>=s-.001&&b<=t+.001)
   assert.ok(p,'missing NW foundation '+a+','+b)
   near(land.height(a,b),p.height,.001,p.id)
   corners++
  }
 }
 // All four lattice points used for interpolation at the bent track
 // edge must be at the same grade as the straight, including at the seam.
 const datum=land.height(185,-1736)
 let bends=0
 for(let i=0;i<720;i++){
  const t=i*Math.PI/360
  for(const r of [35.6,45.36]){
   const x=185+44*Math.sign(Math.cos(t))+r*Math.cos(t),z=-1736+r*Math.sin(t)
   for(const a of [Math.floor(x),Math.ceil(x)])for(const b of [Math.floor(z),Math.ceil(z)]){
    near(land.height(a,b),datum,.001,'bend')
    bends++
   }
  }
 }
 console.log({roadSamples,maxChange,lattice,corners,bends})
 districts.splice(0,districts.length,northwestDistrict)
 const source=await readFile('public/XA_DormsNW.glb')
 const parser=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 let pending,before
 loader.loadAsync=url=>{
  assert.equal(url,'/XA_DormsNW.glb')
  pending=parser.parseAsync(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength),'')
  pending.then(({scene})=>{
   before=0
   scene.traverse(node=>{if(node.isMesh)before++})
  })
  return pending
 }
 const update=streamCampus()
 const camera=new PerspectiveCamera(62,16/9,.042,3800)
 const stepRay=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1)
 const guard=[481,-1597.5]
 assert.ok(obstacle(...guard,.43,0,'restore'))
 assert.equal(obstacle(...guard,.43),'')
 assert.equal(northwestDistrict.canRetry(...guard),false)
 for(let round=0;round<2;round++){
  update(466,-1597.5)
  assert.ok(obstacle(...guard,.43),'async reservation')
  await pending
  await new Promise(resolve=>setImmediate(resolve))
  world.updateMatrixWorld(true)
  const plot=world.getObjectByName('xa-dorms-nw')
  assert.ok(plot)
  const trim=plot.getObjectByName('Northwest facade trim')
  const hardware=plot.getObjectByName('Northwest entrance hardware')
  const addresses=plot.getObjectByName('Northwest addresses')
  assert.equal(addresses.geometry.attributes.position.count,(plan.doors.length+plan.towers.length*2+2)*6)
  let calls=0,batches=0,disposed=0
  plot.traverse(node=>{
   if(!node.isMesh)return
   calls++
   if(node.isInstancedMesh){
    batches++
    node.addEventListener('dispose',()=>disposed++)
   }
  })
  assert.ok(calls<before*.08&&batches>50)
  const faces=()=>trim.children.reduce((n,m)=>n+m.count*m.geometry.index.count/3,0)
  const total=faces()
  // A ray entering each open ground floor should pass between the
  // paired piers, reach its back edge and encounter a real ceiling.
  const clearanceRay=new Raycaster(new Vector3(),new Vector3(0,1,0),0,4)
  const slabs=trim.children.filter(node=>/Mass[23]/.test(node.name))
  let open=0
  for(const {id} of pads){
   if(!/^NW_[XBLGDF]\d+$/.test(id)||plan.towers.some(([key])=>id==='NW_'+key))continue
   const [l,r,a]=plan.pads[id.slice(3)]
   const x=(l+r)/2,z=a+1.31+1.85
   for(let k=-8;k<=8;k+=.5)assert.equal(obstacle(x+k,z,.43),'',id+' open aisle')
   clearanceRay.ray.origin.set(x,level(x,z)+.001,z)
   const hit=clearanceRay.intersectObjects(slabs,false)[0]
   assert.ok(hit&&hit.distance>3.1&&hit.distance<3.32,id+' open ceiling '+hit?.distance)
   open++
  }
  assert.equal(open,49)
  const position=(x,z,lookX,lookZ)=>{
   const y=level(x,z)+2
   camera.position.set(x,y,z)
   camera.lookAt(lookX,y,lookZ)
   camera.updateMatrixWorld(true)
   trim.update(camera)
   hardware.update(camera)
  }
  position(461,-1592,496,-1597.5)
  const nearFaces=faces()
  assert.ok(nearFaces>0&&nearFaces<total*.55)
  assert.ok(hardware.children[0].count>0)
  position(950,-1600,960,-1600)
  assert.equal(faces(),0)
  assert.equal(hardware.children[0].count,0)
  position(461,-1592,496,-1597.5)
  assert.ok(faces()>0&&faces()<=nearFaces,'hysteresis on return')
  // Test the actual packed tread caps, allowing millimetre quantisation.
  let tested=0,worst=0
  const steps=trim.children.filter(node=>node.name.includes('RetainingWall'))
  assert.ok(steps.length)
  const border=steps.filter(node=>node.material.name==='CampusRed')
  for(const [,x,w] of plan.towers){
   // Each long brick border has a single exposed surface, including
   // at the centre where mirrored runs used to overlap by six metres.
   for(const sign of [-1,1])for(const u of [-17.4,-1.67,.581,2.142,17.4]){
    const a=x+u,z=-w+sign*24.036,y=level(a,z)+.015
    stepRay.ray.origin.set(a,y+.4,z)
    const tops=stepRay.intersectObjects(border,false).filter(hit=>Math.abs(hit.point.y-y)<.002)
    assert.equal(tops.length,1,'brick border at '+a+','+z)
   }
   for(const sign of [-1,1])for(let j=1;j<=8;j++)for(const lateral of [-2,0,2]){
    const a=x+sign*(21.67+j*.36),z=-w+lateral
    assert.equal(obstacle(a,z,.43),'','stair '+a+','+z)
    const y=level(a,z)
    stepRay.ray.origin.set(a,y+.4,z)
    const hit=stepRay.intersectObjects(steps,false)[0]
    assert.ok(hit,'missing step '+a+','+z)
    worst=Math.max(worst,Math.abs(hit.point.y-y))
    tested++
   }
  }
  assert.ok(worst<.002,'tread error '+worst)
  for(const [a,b] of [[185,-1736],[185,-1777],[102,-1736],[461,-1592],[470,-1170],[-25,-1686],[131,-1774]]){
   assert.equal(obstacle(a,b,.43),'','clear route '+a+','+b)
  }
  near(level(185,-1736),datum+.0235,.001,'turf')
  near(level(185,-1777),datum+.024,.001,'track')
  near(level(102,-1736),datum+.024,.001,'turn')
  for(const [key,x,z,yaw] of plan.doors){
   assert.ok(obstacle(x,z,.43,0,'restore'),key+' stair wall')
   assert.equal(northwestBlocked(x+Math.sin(yaw)*1.1,z+Math.cos(yaw)*1.1,.43),false,key+' entrance')
  }
  update(0,0)
  assert.equal(walls.length,0)
  assert.equal(disposed,batches)
  assert.equal(world.children.length,0)
  assert.equal(obstacle(...guard,.43),'')
  near(level(185,-1736),datum,.001,'unloaded track')
  console.log({before,calls,batches,total,nearFaces,tested,worst,open})
 }
}finally{await server.close()}
