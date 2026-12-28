import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {Box3,PerspectiveCamera,Raycaster,Vector3,MeshBasicMaterial} from 'three'

const plan=JSON.parse(await readFile('src/scene/lakeStage.json','utf8'))
const {center:[cx,cz],angle,grade,seats,stage,lamps,columns}=plan
const tau=2*Math.PI
function point(u,v){
 return [cx+u*Math.cos(angle)-v*Math.sin(angle),cz-u*Math.sin(angle)-v*Math.cos(angle)]
}
const polar=(r,t)=>point(r*Math.cos(t),r*Math.sin(t))

// Optional input for the footprint comparison. Use decoded world triangles,
// not the generator's nominal radii, the roof, or the outer apron.
function footprints(surfaces){
 const result={stage:[],gallery:[]}
 for(const mesh of surfaces){
  const {index,attributes:{position}}=mesh.geometry
  const points=Array.from({length:position.count},(_,i)=>
   new Vector3().fromBufferAttribute(position,i).applyMatrix4(mesh.matrixWorld))
  const group=mesh.parent.name.startsWith('Gallery')||mesh.name.startsWith('Gallery')?'gallery':'stage'
  for(let i=0;i<(index?.count??points.length);i+=3){
   const tri=[i,i+1,i+2].map(j=>points[index?index.getX(j):j])
   const [a,b,c]=tri
   if(a.y<=grade+.001||Math.max(a.y,b.y,c.y)-Math.min(a.y,b.y,c.y)>=.001)continue
   // The bamboo skirting has a cap just below the actual boards.
   if(mesh.material.name==='Bamboo'&&a.y<grade+stage.count*stage.rise-.002)continue
   if((b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)>=0)continue
   result[group].push(tri.map(p=>[+p.x.toFixed(5),+p.z.toFixed(5)]))
  }
 }
 return result
}

export async function checkLakeStage({load,world,pending,update}){
 const {level,obstacle,terrainFloor,setTerrainSampler}=await load('site')
 const {land}=await load('xiangan')
 const {restoreAxis}=await load('axis')
 const {createTerrainMesh}=await load('terrainMesh')
 const terrain=createTerrainMesh(terrainFloor,new MeshBasicMaterial())
 terrain.update(cx,cz)
 setTerrainSampler(terrain.sample)
 const lake=land.waters.find(w=>w.name.startsWith('芙蓉湖东区'))
 assert.ok(lake.distance(cx,cz)>27)
 for(const [x,z] of lake.points)assert.equal(terrainFloor(x,z),land.height(x,z,true),'moved waterline')
 // Keep the Blender proof on the same bank as the production scene.
 const studio=process.argv.includes('--studio')
 if(studio){
  await mkdir('.work',{recursive:true})
  const grid=Array.from({length:151},(_,i)=>Array.from({length:151},(_,j)=>
   +terrainFloor(i-55,-530-j).toFixed(4)))
  await writeFile('.work/lake-stage-ground.json',JSON.stringify({grid,points:lake.points,level:lake.level}))
 }
 const entry=point(34,0),inside=point(-7,1)
 const original=level(cx,cz)
 let maxError=0,contacts=0,cleared=0,disposed=0
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.32)
 for(let cycle=0;cycle<2;cycle++){
  update(...entry)
  assert.equal(pending.length,1)
  assert.ok(obstacle(...inside,.43),'unreserved backstage')
  assert.equal(obstacle(...inside,.43,0,'restore'),'','old save rejected before recovery')
  assert.equal(level(cx,cz),original,'phantom deck before decoding')
  await Promise.all(pending.splice(0))
  await new Promise(resolve=>setImmediate(resolve))
  const scene=world.getObjectByName('lake-stage')
  assert.ok(scene)
  scene.updateMatrixWorld(true)
  const surfaces=[],roof=[]
  let instances=0
  scene.traverse(o=>{
   if(!o.isMesh)return
   const name=o.material.name
   if(['CampusPearl','Bamboo'].includes(name))surfaces.push(o)
   if(o.isInstancedMesh){
    instances++
    o.addEventListener('dispose',()=>disposed++)
   }
  })
  if(studio&&!cycle)await writeFile('.work/lake-stage-footprints.json',JSON.stringify(footprints(surfaces)))
  const camera=new PerspectiveCamera(),lod=scene.getObjectByName('Stage canopy')
  function from(distance){
   camera.position.set(cx+distance,grade+2,cz)
   camera.updateMatrixWorld()
   lod.update(camera)
   let draws=0,triangles=0
   const bounds=new Box3()
   roof.length=0
   scene.traverseVisible(o=>{
    if(!o.isMesh)return
    const name=o.material.name
    draws++
    triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)*(o.count??1)/3
    if(['Petal','Fabric','Rib'].includes(name))roof.push(o)
    if(name==='Marker')assert.equal(o.count,lamps.count)
    if(name==='Petal'){
     assert.equal(o.count,3)
     bounds.expandByObject(o)
    }
   })
   assert.ok(!bounds.isEmpty())
   return {draws,triangles,bounds}
  }
  const far=from(160)
  assert.equal(from(106).triangles,far.triangles,'no hysteresis on approach')
  const near=from(30)
  assert.equal(from(106).triangles,near.triangles,'no hysteresis on retreat')
  assert.ok(far.triangles<near.triangles&&far.draws<=near.draws,'canopy detail did not switch')
  for(const k of ['min','max'])assert.ok(near.bounds[k].distanceTo(far.bounds[k])<1,'canopy moved')
  if(!cycle)console.log({stageNear:near.triangles,stageFar:far.triangles,draws:[near.draws,far.draws],instances})
  function contact([x,z],h){
   const height=level(x,z)
   assert.ok(Math.abs(height-h)<.001,'stale tread '+[x,z,height,h])
   ray.ray.origin.set(x,h+.09,z)
   const hit=ray.intersectObjects(surfaces,false)[0]
   assert.ok(hit,'no tread at '+[x,z])
   const error=Math.abs(hit.point.y-height)
   assert.ok(error<.002,'deck height '+[x,z,error])
   maxError=Math.max(maxError,error)
   contacts++
  }
  // Independent OSM controls (ways 1466730532 / 1467233384) catch
  // misplaced model and JSON even if both drift together.
  assert.ok(Math.hypot(cx-17.91,cz+602.68)<.1)
  assert.ok(Math.abs(stage.radius-20)<.1)
  for(const [x,z] of [[44,-605],[39,-620],[44,-590]]){
   assert.ok(level(x,z)>terrain.sample(x,z)+.008,'missing seating at '+[x,z])
  }
  for(let i=0;i<72;i++){
   const a=(i+.31)*tau/72
   for(let j=0;j<stage.count;j++){
    contact(polar(stage.radius-(j+.44)*stage.tread,a),grade+(j+1)*stage.rise)
   }
   contact(polar(20.8,a),grade)
   contact(polar(13,a),grade+stage.count*stage.rise)
   assert.equal(obstacle(...polar(20.65,a),.43),'','closed apron')
  }
  for(let i=0;i<seats.segments;i++){
   const a=seats.angle[0]+(seats.angle[1]-seats.angle[0])*(i+.37)/seats.segments
   for(let j=0;j<seats.count;j++){
    const d=seats.radius+(j+.43)*seats.tread
    contact(point(seats.center[0]+d*Math.cos(a),seats.center[1]+d*Math.sin(a)),grade+(j+1)*seats.rise)
   }
  }
  // From the approach, descend through the gallery, climb the five
  // circular risers and pass under the fly bars to the screen.
  let previous
  for(let i=350;i>=-30;i--){
   const [x,z]=point(i/10,0)
   assert.equal(obstacle(x,z,.43),'','blocked aisle')
   const h=level(x,z)
   if(previous!==undefined)assert.ok(Math.abs(previous-h)<.24,'step too high at '+i)
   previous=h
  }
  const up=new Raycaster(new Vector3(),new Vector3(0,1,0),0,16)
  for(let i=0;i<3;i++){
   const a=i*tau/3
   const [x,z]=polar(10,a)
   up.ray.origin.set(x,grade+1,z)
   const hit=up.intersectObjects(roof,false)[0]
   assert.ok(hit&&hit.distance>8,'missing petal or low fabric')
  }
  const check=[[...inside],...Array.from({length:3},(_,i)=>polar(columns.radius,(i+.5)*tau/3))]
  for(let i=0;i<lamps.count;i++){
   const p=polar(lamps.radius,(i+.5)*tau/lamps.count)
   assert.equal(obstacle(...p,.2,1,false),'','low lamp shortened follow camera')
   check.push(p)
  }
  for(const [x,z] of check){
   assert.ok(obstacle(x,z,.43),'walked through stage hardware')
   for(const ride of [true,false]){
    const p={x,z,bx:x,bz:z,ba:cleared*.7,ride}
    restoreAxis(p)
    assert.equal(obstacle(p.x,p.z,.43),'')
    if(ride)assert.deepEqual([p.x,p.z],[p.bx,p.bz])
    for(const d of [-.55,0,.55])assert.equal(obstacle(p.bx+Math.sin(p.ba)*d,p.bz-Math.cos(p.ba)*d,.39),'')
    cleared++
   }
  }
  update(660,-30)
  assert.equal(disposed,(cycle+1)*instances)
  assert.equal(world.children.length,0)
  assert.equal(level(cx,cz),original)
  assert.equal(obstacle(...inside,.43),'','leaked stage collision')
 }
 terrain.dispose()
 setTerrainSampler(terrainFloor)
 console.log({stageContacts:contacts,maxError,cleared,disposed})
}
