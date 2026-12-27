import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { createServer } from 'vite'

// Headless engine only. Use real stream, packed meshes, station and terrain.
test('shuttle parks on all tyres and leaves the platform and old saves usable',async t=>{
  const server=await createServer({
    configFile:false,envDir:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true},
    plugins:[{name:'shuttle',load(id){
      if(id.endsWith('/src/scene/engine.ts'))return `
        import {MathUtils,Scene,Texture} from 'three'
        export const {clamp,lerp}=MathUtils,ramp=x=>clamp(x,0,1)
        export const world=new Scene(),cam={},renderer={compileAsync:async()=>{}},loader={},normalSurfaces={},prepare=x=>x
        export const glow=()=>{},sheet=()=>new Texture(),texture=()=>new Texture(),wetness={value:0},darkness={value:0}
      `
    }}],
  })
  t.after(()=>server.close())
  const load=name=>server.ssrLoadModule('/src/scene/'+name+'.ts')
  const {world,loader,darkness,wetness}=await load('engine')
  const {districts,streamCampus}=await load('campus')
  const {shuttleDistrict,shuttleBarrier,updateShuttle}=await load('shuttle')
  const {furongDistrict}=await load('furong')
  const {obstacle,clearLine,terrainFloor}=await load('site')
  const {createTerrainMesh}=await load('terrainMesh')
  const [X,,Z]=shuttleDistrict.bounds[0]
  const c=Math.cos(.67),s=Math.sin(.67)
  const at=(u,v)=>[X+c*u+s*v,Z-s*u+c*v]
  const terrain=createTerrainMesh(terrainFloor,new MeshBasicMaterial())
  terrain.update(X,Z)
  t.after(()=>terrain.dispose())
  assert.ok(districts.includes(shuttleDistrict))
  districts.splice(0,districts.length,shuttleDistrict)
  t.after(furongDistrict.collisions())
  const parser=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  let pending
  loader.loadAsync=url=>pending=readFile('public'+url).then(data=>
    parser.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),''))
  const update=streamCampus()
  update(0,0)
  assert.equal(pending,undefined)
  update(X,Z)
  await pending
  await new Promise(resolve=>setImmediate(resolve))
  world.updateMatrixWorld(true)
  const model=world.getObjectByName(shuttleDistrict.id)
  assert.ok(model)
  const [x,z]=at(0,1.7)
  const p={x,z,lx:x,lz:z,bx:0,bz:0,ba:0,ride:false,helper:-1,people:[]}
  const [bx,bz]=at(3.1,0)
  for(const occupied of [{x:X,z:Z},{lx:X,lz:Z},{people:[[X,Z]]},{bx,bz,ba:Math.PI/2-.67}]){
    assert.equal(updateShuttle({...p,...occupied}),false)
    assert.equal(model.visible,false)
    assert.equal(obstacle(X,Z,.43),'')
  }
  assert.equal(updateShuttle(p),true)
  assert.equal(obstacle(X,Z,.43),'校园接驳车')
  assert.equal(obstacle(X,Z,.2,1,false),'校园接驳车')
  assert.equal(obstacle(X,Z,.43,0,'restore'),'')
  // Walk the entire station in front of the sign and beyond both ramps.
  for(const v of [1.6,2.75,3.29,-2.1])
    assert.ok(clearLine(...at(-5.2,v),...at(12,v),.43),'corridor '+v)
  for(const u of [-3.1,3.1])assert.ok(clearLine(...at(u,-2),...at(u,3),.43))
  assert.equal(clearLine(...at(0,-2),...at(0,3),.43),false)
  // Turn in place at the door, including a suitcase aimed under the step.
  const [ox,oz]=at(0,1.46)
  let [lx,lz]=at(.5,1.46)
  for(let i=0;i<360;i++){
    let [tx,tz]=at(.52*Math.cos(i*Math.PI/180),1.46+.52*Math.sin(i*Math.PI/180))
    const owner={x:ox,z:oz}
    const [dx,dz]=shuttleBarrier.caseTargetShift(tx,tz,owner)??[0,0]
    ;[lx,lz]=shuttleBarrier.slideCase(lx,lz,tx+dx,tz+dz,.5,owner)
    assert.equal(obstacle(lx,lz,.29),'')
    assert.ok(Math.hypot(lx-ox,lz-oz)>.444)
  }

  const camera=new PerspectiveCamera(),lod=model.getObjectByProperty('isLOD',true)
  const [near,far]=lod.levels.map(level=>level.object)
  for(const [d,close] of [[10,true],[40,false],[33,false],[29,true],[33,true]]){
    camera.position.copy(model.position).x+=d
    camera.updateMatrixWorld(true)
    lod.update(camera)
    assert.deepEqual([near.visible,far.visible],[close,!close])
  }
  for(const root of [near,far]){
    const materials=new Map()
    let draws=0,triangles=0
    root.traverse(o=>{
      if(!o.isMesh)return
      materials.set(o.material.name,o)
      draws++
      triangles+=(o.geometry.index??o.geometry.attributes.position).count/3
    })
    assert.equal(draws,5)
    t.diagnostic(root.name+' geometry '+draws+' draws, '+triangles+' triangles')
    const body=materials.get('Shuttle_Finish')
    const {position:pos,finish}=body.geometry.attributes
    const finishes=new Set()
    for(let i=0;i<finish.count;i++)
      finishes.add([Math.round(finish.getX(i)*255),Math.round(finish.getY(i)*255)].join(','))
    // Keep the rubber, aluminium and painted panels distinct after batching.
    assert.ok(finishes.size>=3)
    const point=new Vector3(),gaps=[Infinity,Infinity,Infinity,Infinity]
    for(let i=0;i<pos.count;i++){
      point.fromBufferAttribute(pos,i)
      if(point.y>.1)continue
      const index=Number(point.x>0)*2+Number(point.z>0)
      point.applyMatrix4(body.matrixWorld)
      gaps[index]=Math.min(gaps[index],point.y-terrain.sample(point.x,point.z))
    }
    t.diagnostic(root.name+' tyre gaps (mm) '+gaps.map(g=>(g*1000).toFixed(3)))
    assert.ok(gaps.every(g=>Math.abs(g)<.001))
    assert.equal(materials.get('Shuttle_Glass').material.depthWrite,false)
    for(const name of ['Shuttle_Head','Shuttle_Tail','Shuttle_LED']){
      const m=materials.get(name).material
      const intensity=(rain,night)=>{
        wetness.value=rain
        darkness.value=night
        m.onBeforeRender()
        return m.emissiveIntensity
      }
      const day=intensity(0,0),rain=intensity(1,0),night=intensity(0,1)
      assert.ok(day>0 && rain>day && night>rain && intensity(0,0)===day)
    }
  }
  let disposed=false
  near.getObjectByProperty('isMesh',true).geometry.addEventListener('dispose',()=>disposed=true)
  update(X+124,Z)
  assert.equal(model.parent,world)
  update(0,0)
  assert.ok(disposed)
  assert.equal(model.parent,null)
  assert.equal(updateShuttle(p),false)
  assert.equal(obstacle(X,Z,.43),'')
})
