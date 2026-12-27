import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createServer} from 'vite'
import {Box3,Raycaster,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'

// Read the packed district instead of deriving expected tread heights from
// the collision table. No canvas, network requests or rendering are needed.
const server=await createServer({
 configFile:false,server:{middlewareMode:true,hmr:false,watch:null},
 optimizeDeps:{noDiscovery:true},
 plugins:[{name:'furong-test',load(id){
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
 const {stopWalk}=await load('furongSite')
 const {level,obstacle,restoreBikeHeading}=await load('site')
 const {land,xiangan,roadGrade}=await load('xiangan')
 // Verify the stepped pad perimeter against the final terrain rather than
 // the DSM. The sign bases continue 7-11 cm below their sloping verge.
 const {buildingPads}=await load('xiangan')
 const {default:plan}=await server.ssrLoadModule('/src/scene/furong.json')
 const height=id=>buildingPads.find(p=>p.id===id).height
 for(const [x,y,w,d,a] of plan.walls){
  const isStop=x>=240&&x<300
  const grade=isStop?land.height(267.08,-363.52):height(x<240?'lin':'furong-2')
  for(const t of [-.5,0,.5])for(const v of [-.5,0,.5]){
   const u=x+t*w*Math.cos(a)-v*d*Math.sin(a)
   const z=-y-t*w*Math.sin(a)-v*d*Math.cos(a)
   assert.ok(Math.abs(land.height(u,z)-grade)<(isStop?.065:.001),'contact '+u+','+z)
  }
 }
 // The east side of the plaza runs parallel to a bend. A centreline
 // probe misses the steepest transverse grade just inside the kerb.
 let clearance=Infinity
 const [left,right,start,end]=plan.decks[0]
 for(let x=left;x<=right;x+=.5)for(let z=-start;z>=-end;z-=.5){
  clearance=Math.min(clearance,land.roadDistance(x,z))
  assert.ok(Math.abs(land.height(x,z)-height('lin'))<.001,'plaza at '+x+','+z)
 }
 assert.ok(clearance>3.25,'plaza enters the road shoulder')
 let shoulderGrade=0
 for(let x=98;x<224;x+=.5)for(let z=-318;z>=-352;z-=.5){
  if(land.roadDistance(x,z)>0)continue
  const h=land.height(x,z)
  assert.ok(Math.abs(h-roadGrade(x,z))<.001,'pad over road '+x+','+z)
  const grade=4*Math.hypot(land.height(x+.25,z)-h,land.height(x,z+.25)-h)
  shoulderGrade=Math.max(shoulderGrade,grade)
 }
 assert.ok(shoulderGrade<.085,'Qunxian verge grade '+shoulderGrade)
 const {streamCampus}=await load('campus')
 const parser=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
 const pending=[]
 loader.loadAsync=url=>{
  if(url!=='/FurongCenter.glb')return new Promise(()=>{})
  const promise=readFile('public/FurongCenter.glb').then(data=>
   parser.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),''))
  pending.push(promise)
  return promise
 }
 const update=streamCampus()
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.3)
 const base=land.height(179,-366)
 const doorways=[174.8,179,183,187.2]
 for(const [x,z] of [[181,-378],[122,-390],[334.8,-389.5],[363,-365],[381,-466],[266.296,-362.899],[267.08,-363.52]]){
  assert.equal(obstacle(x,z,.43),'')
  assert.equal(obstacle(x,z,.43,0,'restore'),'芙蓉生活区')
  assert.equal(restoreBikeHeading(x,z,.6),undefined)
 }
 let platformSamples=0,platformError=0,kerbGap=Infinity,maxRamp=0
 let maxError=0,samples=0,draws=0,triangles=0,instances=0,unbatched=0
 for(let cycle=0;cycle<2;cycle++){
  // The west footpath remains outside neighbouring sports and Nanguang loads.
  update(138,-428)
  assert.equal(obstacle(181,-378,.43),'芙蓉生活区','not reserved while decoding')
  assert.equal(level(179,-368),base)
  await Promise.all(pending.splice(0))
  await new Promise(resolve=>setImmediate(resolve))
  world.updateMatrixWorld(true)
  const plot=world.getObjectByName('furong-center')
  assert.ok(plot)
  // Sample the actual rendered stone faces, including the two end ramps,
  // independent of boardingLevel and of the collision records for the sign.
  const platform=plot.getObjectByName('Furong boarding platform')
  assert.ok(platform?.isMesh)
  const sign=plot.children.find(node=>node.name.startsWith('BUS_'))
  assert.ok(sign)
  const foot=new Box3().setFromObject(sign,true).min.y
  assert.ok(Math.abs(foot+.11-level(267.08,-363.52))<.001,'sign sockets seated')
  let released=0
  for(const asset of [platform.geometry,platform.material])
   asset.addEventListener('dispose',()=>released++)
  const c=Math.cos(Math.PI+.67),s=Math.sin(Math.PI+.67)
  const stopPoint=(u,v)=>[267.08+c*u-s*v,-363.52-s*u-c*v]
  const rear=platform.getObjectByName('Furong rear guide')
  assert.ok(rear?.isMesh)
  const inward=new Vector3(s,0,c)
  for(const y of [1.22,2.34]){
   const [x,z]=stopPoint(0,.8)
   const hit=new Raycaster(new Vector3(x,level(267.08,-363.52)+y,z),inward,0,1).intersectObject(rear)[0]
   assert.ok(hit&&hit.distance>.71&&hit.distance<.74,'guide faces campus')
  }
  for(const [i,u] of [[1,8.4],[2,-8.4]]){
   const [x,z]=stopPoint(u,-1.1)
   assert.ok(Math.hypot(stopWalk[i][0]-x,stopWalk[i][1]-z)<.004)
   for(let j=0;j<=50;j++){
    const [a,b]=stopWalk[i===1?0:3]
    assert.equal(obstacle(x+(a-x)*j/50,z+(b-z)*j/50,.43),'','approach path')
   }
  }
  for(const v of [-3.299,-3.18,-2.691,-1.64,-.76,.33,1.079]){
   let last
   for(let j=0;j<=120;j++){
    const [x,z]=stopPoint(-8.394+j*.1399,v)
    const ground=land.height(x,z)
    kerbGap=Math.min(kerbGap,land.roadDistance(x,z))
    ray.ray.origin.set(x,ground+.44,z)
    const [hit]=ray.intersectObject(platform,false)
    assert.ok(hit,'gap in boarding platform at '+x+','+z)
    const top=level(x,z)
    platformError=Math.max(platformError,Math.abs(top-hit.point.y))
    if(last!==undefined)maxRamp=Math.max(maxRamp,Math.abs(top-last)/.1399)
    last=top
    platformSamples++
    assert.ok(top-ground>.004&&top-ground<.16,'platform grading '+(top-ground))
    if(j===0||j===120)assert.ok(top-ground<.045,'ramp meets path')
    if(v===-1.64)assert.equal(obstacle(x,z,.43),'','waiting area')
   }
  }
  assert.ok(platformError<.001)
  const studs=platform.getObjectByName('Furong warning studs')
  assert.equal(studs.count,320)
  for(let j=0;j<20;j++)for(const v of [-2.715,-2.59]){
   const [x,z]=stopPoint(-8.4+(j+.0625)*.84,v)
   const ground=level(x,z)
   ray.ray.origin.set(x,ground+.25,z)
   const [hit]=ray.intersectObject(studs,false)
   assert.ok(hit && hit.point.y-ground>.005 && hit.point.y-ground<.006,'warning stud height')
  }
  assert.ok(maxRamp<.08)
  assert.ok(kerbGap>.2,'platform cuts into Qunxian road')
  for(const u of [-1,0,1,1.72]){
   const [x,z]=stopPoint(u,0)
   assert.ok(Math.abs(level(x,z)-level(267.08,-363.52))<.05,'sign and bin feet')
  }
  const batches=[]
  let disposed=0
  draws=triangles=instances=unbatched=0
  plot.traverse(o=>{
   if(!o.isMesh)return
   draws++
   unbatched+=o.count??1
   triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.count??1)
   if(o.isInstancedMesh){
    batches.push(o.count)
    instances++
    o.addEventListener('dispose',()=>disposed++)
   }
  })
  assert.ok(draws<unbatched*.6,'storey instancing regressed')
  assert.ok(batches.includes(10),'linked levels are not instanced')
  for(const x of doorways)for(let j=0;j<6;j++)for(const dx of [-.56,0,.56])for(const t of [.15,.5,.85]){
   const z=-(366.8+(j+t)*.39)
   assert.equal(obstacle(x+dx,z,.43),'')
   ray.ray.origin.set(x+dx,base+1.2,z)
   const hit=ray.intersectObject(plot,true)[0]
   assert.ok(hit)
   const error=Math.abs(level(x+dx,z)-hit.point.y)
   maxError=Math.max(maxError,error)
   assert.ok(error<.002,'tread '+j+' differs by '+error)
   assert.ok(Math.abs(level(x+dx,z)-base-.036-.144*(j+1))<.00001)
   samples++
  }
  // No oversized oriented collider may block the residential courtyard.
  for(let i=-23;i<23;i+=.25){
   const x=348.875+i*Math.cos(.83),z=-(377.15+i*Math.sin(.83))
   assert.equal(obstacle(x,z,.94),'','dormitory courtyard')
  }
  for(let w=372;w<392;w+=.1)assert.equal(obstacle(146,-w,.43),'','gallery walk')
  for(const road of xiangan.roads)for(let j=1;j<road.points.length;j++){
   const [x,z]=road.points[j-1],[X,Z]=road.points[j]
   for(let k=0;k<100;k++){
    const a=x+(X-x)*k/100,b=z+(Z-z)*k/100
    if(a>100&&a<400&&b< -310&&b> -510)
      assert.equal(obstacle(a,b,.94),'',road.name+' blocked at '+a+','+b)
   }
  }
  for(const [x,z] of [[181,-369.65],[177,-367],[181,-378],[362.95,-364.8],[380.9,-467]])
   assert.equal(obstacle(x,z,.43),'芙蓉生活区')
  update(700,-700)
  assert.equal(disposed,instances)
  assert.equal(released,2)
  assert.equal(level(267.08,-363.52),land.height(267.08,-363.52))
  assert.equal(obstacle(181,-378,.43),'')
  assert.equal(level(179,-368),base)
  assert.equal(world.getObjectByName('furong-center'),undefined)
 }
 console.log({platformSamples,platformError,kerbGap,maxRamp,samples,maxError,shoulderGrade,clearance,draws,triangles,instances,unbatched})
}finally{await server.close()}
