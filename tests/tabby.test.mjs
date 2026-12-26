import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { Box3, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { tabby, welcomeCat } from '../src/scene/npc.ts'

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
  const person = {x:12,z:-33,bx:10.82,bz:-71.6,ba:0,ride:false,mode:1}
  update(0,{...person,x:13.28,z:-33.2})
  assert.equal(obstacles.length,0)
  update(.1,person)
  assert.equal(obstacles.length,1)
  const [l,r,a,b,h]=obstacles[0]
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
})
