import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { Box3, Group, Scene, Vector3 } from 'three'
import { createServer } from 'vite'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { caseClearance, caseTargetShift, helperInShelter, helperOffset, slideCase, tabby, welcomeCat } from '../src/scene/npc.ts'

const bytes = await readFile(new URL('../public/npc/Tabby.glb', import.meta.url))
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const model = (await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')).scene

test('packed tabby rests on all four paws, including during a weather change',()=>{
  const root = model.clone(), level=.14
  const pose = tabby(root,()=>level)
  const coat = root.getObjectByName('TabbyCoat')
  const p = new Vector3(), feet = new Set()
  const pos = coat.geometry.attributes.position
  coat.updateMatrix()
  for(let i=0;i<pos.count;i++){
    p.fromBufferAttribute(pos,i).applyMatrix4(coat.matrix)
    if(Math.abs(p.y)<1e-5)feet.add(Math.sign(p.x)+','+Math.sign(p.z))
  }
  assert.equal(feet.size,4)
  const ground = new Box3()
  for(let i=0;i<240;i++){
    pose(i/60,12,-33,i>=60 && i<180)
    root.updateMatrixWorld(true)
    assert.ok(Math.abs(ground.setFromObject(root,true).min.y-level)<1e-5)
    assert.ok(Math.abs(ground.setFromObject(coat,true).min.y-level)<1e-5)
    assert.ok(ground.setFromObject(root.getObjectByName('TabbyTail'),true).min.y>level)
  }
})

test('a visitor raises the head, rain closes the eyes and extends the canopy',()=>{
  const root = model.clone(), pose = tabby(root,()=>.14)
  const neck = root.getObjectByName('TabbyNeck'), tail = root.getObjectByName('TabbyWag')
  const eyes = root.getObjectByName('TabbyBlink'), roof = root.getObjectByName('TabbySlide')
  pose(0,0,0,false)
  const rest = neck.rotation.x, idle = tail.rotation.y
  pose(.4,0,0,false)
  assert.equal(tail.rotation.y,idle)
  pose(.5,12,-33,false)
  assert.ok(neck.rotation.x<rest-.15 && eyes.scale.y>.99)
  assert.notEqual(tail.rotation.y,idle)
  pose(1.5,12,-33,true)
  assert.ok(roof.position.z>.15 && eyes.scale.y<.05 && neck.rotation.x>rest)
  pose(2.5,12,-33,false)
  assert.ok(roof.position.z<-.12 && eyes.scale.y>.99)
})

test('one small collision footprint stays clear of the check-in desk and walking lane',async()=>{
  const world=new Scene(), obstacles=[]
  const update = welcomeCat({world,level:()=>.14,prepare:s=>s,
    loader:{loadAsync:async()=>({scene:model.clone()})},
    bounds:(...box)=>{obstacles.push(box);return ()=>obstacles.pop()}})
  await Promise.resolve()
  const person = {x:12,z:-33,bx:10.82,bz:-71.6,ba:0,ride:false,mode:1,
    helper:-1,lx:11.6,lz:-33,people:[[9.48,18.2],[12.4,13.6],[12.39,-6.72]]}
  update(0,{...person,x:13.28,z:-33.2})
  assert.equal(obstacles.length,0)
  update(.1,person)
  assert.equal(obstacles.length,1)
  const [l,r,a,b,h,tag,options]=obstacles[0]
  assert.equal(tag,'猫窝')
  assert.equal(options.recoverOnLoad,true)
  assert.ok(l>10.18+.5 && a>-37+1)
  const box = new Box3().setFromObject(world,true)
  assert.ok(box.min.x>l && box.max.x<r && box.min.z>a && box.max.z<b)
  assert.ok(box.max.y<=.14+h)
  update(.2,{...person,bx:13.3,bz:-32.1})
  assert.equal(obstacles.length,0)
  assert.equal(world.children.length,0)
  update(.3,person)
  assert.equal(obstacles.length,1)
  // The same 40 cm gap admits a bicycle but overlaps a pedestrian.
  const pass = { ...person, x:r+.40, z:-33.2, bx:r+.40, bz:-33.2, ride:true }
  for (let i=0;i<101;i++) {
    const z = -34.2 + i*.02
    update(.4+i/60,{...pass,z,bz:z})
    assert.equal(obstacles.length,1)
    assert.equal(world.children.length,1)
  }
  update(3,{...pass,ride:false})
  assert.equal(obstacles.length,0)
  update(4,pass)
  assert.equal(obstacles.length,1)
  update(5,{...pass,ba:Math.PI/2})
  assert.equal(obstacles.length,0)
  update(6,pass)
  assert.equal(obstacles.length,1)
  // An older save may have the owner outside but a case underneath the canopy.
  const old = {...person,lx:13.786,lz:-33.15}
  assert.equal(update(7,old),false)
  assert.equal(obstacles.length,0)
  assert.equal(world.children.length,0)
  assert.equal(update(8,person),true)
  assert.equal(update(9,{...old,ride:true}),true) // high on the rack
  assert.equal(update(10,{...old,ride:true,helper:1}),false) // on foot with a helper
  assert.equal(update(11,person),true)
  const volunteer = {...person,people:[[13.28,-33.2],...person.people.slice(1)]}
  assert.equal(update(12,{...volunteer,helper:0}),false)
  assert.equal(update(13,volunteer),false) // remains there after returning the case
  assert.equal(world.children.length,0)
  assert.equal(update(14,person),true)
  // The first step along a saved path can enter the shelter during the frame.
  const moving = {...volunteer,helper:0}
  const helper = moving.people[0]
  helper[1] = -32.44
  assert.equal(update(15,moving),true)
  helper[1] -= 2.25/60
  assert.ok(helperInShelter(helper))
  assert.equal(update(15,moving),false)
  assert.equal(world.children.length,0)
  assert.equal(obstacles.length,0)
  helper[1] = -34
  assert.equal(update(16,moving),true)
  assert.equal(obstacles.length,1)
})

test('the helper eases back onto the walking line before reaching the corner',()=>{
  assert.equal(helperOffset(14.21,-27,-.94),-.94)
  for(const speed of [2.25,4.1]) for(const direction of [-1,1]){
    let side=-.94
    for(let d=-5;d<5;d+=speed/60){
      const z=-33.2+direction*d
      const next=helperOffset(14.21,z,Math.max(-.94,side-1.7/60))
      assert.ok(next-side<=1.7/60+1e-6)
      side=next
      assert.ok(Math.hypot(Math.max(0,Math.abs(14.21+side-13.28)-.48),
                           Math.max(0,Math.abs(z+33.2)-.48))>.25)
    }
  }
})

test('a trailing case clears the post and extended canopy through turns and reverse travel',()=>{
  const check = (x,z)=>{
    const [dx,dz] = caseClearance(x,z) ?? [0,0]
    const gap = Math.hypot(Math.max(0,Math.abs(x+dx-13.28)-.48),
                           Math.max(0,Math.abs(z+dz+33.2)-.48))
    assert.ok(gap>Math.hypot(.24,.16))
    assert.equal(caseClearance(x+dx,z+dz),undefined)
    return Math.hypot(dx,dz)
  }
  assert.ok(check(13.786,-33.15)>0) // heading 0, standing at (14.20, -33.47)
  assert.ok(check(12.774,-33.26)>0) // heading pi, standing at (12.36, -32.94)
  assert.ok(check(13.28,-33.2)>0)
  assert.equal(check(12,-33),0)
  for (const side of [-1,1]) {
    for (let i=0;i<=360;i++) {
      const angle = i*Math.PI/180
      const x = 13.28+side*.92
      const z = -33.2+side*(i/180-1)
      check(x-.414*Math.cos(angle)-.32*Math.sin(angle),
            z-.414*Math.sin(angle)+.32*Math.cos(angle))
    }
  }
})

test('a hand-off passes around the shelter from either side and reaches the grip',()=>{
  for(const step of [5/60,5/20]) for(const side of [-1,1]) for(const offset of [-.3,0,.3]){
    let x=13.28+side*1.2,z=-33.2
    const tx=13.28-side*.82, tz=-33.2+offset
    for(let i=0;i<60;i++){
      const gap=Math.hypot(tx-x,tz-z)
      if(gap<.25)break
      const [a,b]=slideCase(x,z,tx,tz,step/gap)
      assert.equal(caseClearance(a,b),undefined)
      assert.ok(Math.hypot(x-a,z-b)<step*1.2)
      x=a
      z=b
    }
    assert.ok(Math.hypot(tx-x,tz-z)<.25)
  }
})

test('the first volunteer can take the case while stepping sideways at the east gate',()=>{
  // Player (10.84,16.20) facing the gate, E, then no input. Replay the
  // approach of the first volunteer at 60 Hz through the former overlap.
  const path = [
    [9.37130,17.73485,9.03487,18.13562], [9.36405,17.70384,9.02905,18.10580],
    [9.35681,17.67283,9.02290,18.07570], [9.34956,17.64182,9.01649,18.04538],
    [9.34231,17.61081,9.00988,18.01490], [9.33507,17.57981,9.00313,17.98430],
    [9.32782,17.54880,8.99626,17.95360], [9.32057,17.51779,8.98930,17.92283],
  ]
  for (const shelter of [true,false]) {
    let x=9.70159,z=17.43394
    for (const [px,pz,tx,tz] of path) {
      const step=(5/60)/Math.hypot(tx-x,tz-z)
      const [a,b]=slideCase(x,z,tx,tz,step,{x:px,z:pz},shelter)
      assert.ok(Math.hypot(a-px,b-pz)>=.445-1e-8)
      assert.ok(Math.hypot(a-x,b-z)<=5/60+1e-8)
      x=a
      z=b
    }
  }
})

test('the case rounds either ankle, recovers from old saves and reaches the new hand',()=>{
  const owner={x:0,z:0}
  for (const fps of [20,60,144]) for(const side of [-1,1]) {
    let x=.52,z=0
    const tx=-.52,tz=.01*side
    for(let i=0;i<fps;i++){
      const gap=Math.hypot(tx-x,tz-z)
      if (gap<1e-6) break
      const [a,b]=slideCase(x,z,tx,tz,Math.min(1,5/fps/gap),owner,false)
      assert.ok(Math.hypot(a,b)>=.445-1e-8)
      assert.ok(side*b>=0,'keeps the chosen side of the walker')
      assert.ok(Math.hypot(a-x,b-z)<=5/fps+1e-8)
      x=a
      z=b
    }
    assert.ok(Math.hypot(tx-x,tz-z)<1e-6)
  }
  // With no cat loaded, a save under the shelter must not hit a phantom wall.
  const x=13.28,z=-33.2
  const [a,b]=slideCase(x,z,x+.52,z,.1,{x,z},false)
  assert.ok(Math.abs(a-x-.445)<1e-8 && b===z)
  // A deployed shelter still takes precedence if we recover next to a post.
  const [u,v]=slideCase(x+.92,z,x+.92,z+.52,.1,{x:x+.92,z},true)
  assert.ok(Math.hypot(u-x-.92,v-z)>=.445-1e-8)
  assert.equal(caseClearance(u,v),undefined)
})

test('the packed case leaves foot room even when a turn aims it straight into a post',async()=>{
  const cast = await readFile(new URL('../public/Cast.glb', import.meta.url))
  const scene = (await loader.parseAsync(cast.buffer.slice(cast.byteOffset,cast.byteOffset+cast.byteLength),'')).scene
  const p=new Vector3()
  let radius=0
  for (const name of ['SpinnerBody','SpinnerHandle']) {
    const mesh=scene.getObjectByName(name)
    mesh.updateMatrixWorld(true)
    const pos=mesh.geometry.attributes.position
    for (let i=0;i<pos.count;i++) {
      p.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
      radius=Math.max(radius,Math.hypot(p.x,p.z))
    }
  }
  assert.ok(radius>.24 && radius<.246)
  // At x=14.191, z=-33.2 and 38 degrees the normal alone leaves only 14 cm.
  const poses=[[14.191,-33.2],[12.36,-32.94],[14.20,-33.47],[14.07,-33.99],[13.28,-32.28],
               [14.191,-33.68],[14.191,-32.72]]
  for (const [x,z] of poses) for(const dt of [1/120,1/60,1/20]) for(const direction of [-1,1]) {
    let cx=x, cz=z+.52
    for (let i=0;i<360;i++) {
      const a=direction*i*Math.PI/180
      const tx=x-.414*Math.cos(a)-.32*Math.sin(a)
      const tz=z-.414*Math.sin(a)+.32*Math.cos(a)
      const [dx,dz]=caseTargetShift(tx,tz,{x,z}) ?? [0,0]
      assert.ok(Math.hypot(tx+dx-x,tz+dz-z)-radius>.199)
      assert.equal(caseClearance(tx+dx,tz+dz),undefined)
      const gap=Math.hypot(cx-tx-dx,cz-tz-dz)
      if (gap<.25) {
        cx=tx+dx
        cz=tz+dz
      } else {
        [cx,cz]=slideCase(cx,cz,tx+dx,tz+dz,5*dt/gap,{x,z})
      }
      assert.ok(Math.hypot(cx-x,cz-z)-radius>.199)
      assert.equal(caseClearance(cx,cz),undefined)
    }
  }
})

test('a late or failed optional model never leaves an invisible obstacle',async t=>{
  const state={x:12,z:-33,bx:10.82,bz:-71.6,ba:0,ride:false,mode:1,
    helper:-1,lx:11.6,lz:-33,people:[[9.48,18.2],[12.4,13.6],[12.39,-6.72]]}
  const world=new Scene(), obstacles=[]
  const args={world,level:()=>.14,prepare:s=>s,
    bounds:(...box)=>{obstacles.push(box);return ()=>obstacles.pop()}}
  let finish
  const update=welcomeCat({...args,loader:{loadAsync:()=>new Promise(resolve=>{finish=resolve})}})
  assert.equal(update(0,state),false)
  finish({scene:model.clone()})
  await Promise.resolve()
  assert.equal(update(.1,{...state,x:13.28,z:-33.2}),false)
  assert.equal(obstacles.length,0)
  assert.equal(update(.2,state),true)
  assert.equal(update(.3,{...state,lx:13.28,lz:-33.2}),false)
  const warn=t.mock.method(console,'warn',()=>{})
  for(const loadAsync of [async()=>{throw Error('offline')},async()=>({scene:new Scene()})]){
    const failed=welcomeCat({...args,loader:{loadAsync}})
    await new Promise(resolve=>setImmediate(resolve))
    assert.equal(failed(1,state),false)
    assert.equal(world.children.length,0)
    assert.equal(obstacles.length,0)
  }
  assert.equal(warn.mock.callCount(),2)
})

test('the public rig reaches the actual rail on either side and frees the waving hand', async()=>{
  // Keep the production player, skeleton, rail and IK, replacing only the renderer.
  const server=await createServer({
    configFile:false,envDir:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},
    optimizeDeps:{noDiscovery:true},plugins:[{name:'tabby-rail',load(id){
      if(id.endsWith('/src/scene/engine.ts'))return `
        import {PerspectiveCamera} from 'three'
        export const cam=new PerspectiveCamera(),loader={}
      `
    }}],
  })
  try {
    const engine=await server.ssrLoadModule('/src/scene/engine.ts')
    engine.loader.loadAsync=async url=>{
      const b=await readFile(new URL('../public'+url,import.meta.url))
      return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
    }
    const {loadPlayer}=await server.ssrLoadModule('/src/scene/player.ts')
    const {bag}=await server.ssrLoadModule('/src/scene/cast.ts')
    const actor=await loadPlayer(), luggage=bag(), root=new Group()
    root.add(actor.root)
    luggage.retract(.039/.298)
    const left=actor.root.getObjectByName('PalmGrip')
    const right=actor.root.getObjectByName('CampusB_HandR')
    const palm=(s)=>root.worldToLocal(s>0 ? left.getWorldPosition(new Vector3()) :
      right.localToWorld(left.position.clone().setX(-left.position.x)))
    // Day, rain, a turn with the rail ahead, and a turn with the rail behind.
    for(const [x,z,heading] of [[14.20,-33.47,0],[12.36,-32.94,180],[14.191,-33.2,38],[14.191,-33.2,37]]){
      root.position.set(x,.14,z)
      root.rotation.y=Math.PI-heading*Math.PI/180
      const target=root.localToWorld(new Vector3(.414,0,-.32))
      const [dx,dz]=caseTargetShift(target.x,target.z,root.position)
      luggage.root.position.copy(target).add(new Vector3(dx,0,dz))
      luggage.root.quaternion.copy(root.quaternion)
      const rail=root.worldToLocal(luggage.grip.getWorldPosition(new Vector3()))
      for(let i=0;i<240;i++){
        actor.pose(i/60,1/60,i<120 ? 0 : 1.72,false,true,undefined,rail)
        assert.ok(palm(Math.sign(rail.x)).distanceTo(rail)<.001)
      }
      if(rail.x<0) {
        actor.pose(5,1/60,0,true,true,undefined,rail)
        assert.ok(palm(-1).y>1.3)
      }
    }
    actor.pose(6,1/60,0,false,true,undefined,new Vector3(2,.917,0))
    assert.ok(palm(1).x<.35)
    actor.pose(7,1/60,0,false,true)
    assert.ok(palm(1).distanceTo(new Vector3(.414,.917,-.227))<.001)
    actor.pose(8,1/60,3,false,false,0)
    assert.ok(palm(1).distanceTo(new Vector3(.293,1.09,.267))<.001)
  }finally{await server.close()}
})
