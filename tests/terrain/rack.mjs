// Apply the real bicycle pitch, suitcase and player animations to the rack.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Box3, Ray, Raycaster, Triangle, Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import {createServer} from 'vite'

const server = await createServer({
  configFile:false, envDir:false, server:{middlewareMode:true,hmr:false,watch:null},
  optimizeDeps:{noDiscovery:true},
  plugins:[{
    name:'rack',
    load(id) {
      if (id.endsWith('/src/scene/engine.ts'))
        return `import * as T from 'three'
        export const cam=new T.PerspectiveCamera(),loader={},world=new T.Scene()
        export const V=T.Vector3,pi=Math.PI,texture=()=>null`
      if (id.endsWith('/src/world.ts'))
        return `export {world,pi,texture} from './scene/engine'
                export {box,ball,make,rod} from './scene/props'
                export const level=()=>0`
    }
  }]
})

// Reject any strap that passes through the telescoping grip, the luggage
// tag, the shell itself or the side handle. Work in the assembled frame.
function triangles(mesh) {
  const {index,attributes:{position}} = mesh.geometry
  const point = i => mesh.getVertexPosition(index ? index.getX(i) : i,new Vector3()).applyMatrix4(mesh.matrixWorld)
  const out = []
  for (let i=0; i<(index?.count ?? position.count); i+=3) {
    const tri = new Triangle(point(i),point(i+1),point(i+2))
    out.push({tri, bound:new Box3().setFromPoints([tri.a,tri.b,tri.c])})
  }
  return out
}

const ray = new Ray(), hit = new Vector3()
function crosses(a,b) {
  for (const [p,q] of [[a.a,a.b],[a.b,a.c],[a.c,a.a]]) {
    ray.origin.copy(p)
    ray.direction.subVectors(q,p).normalize()
    if (ray.intersectTriangle(b.a,b.b,b.c,false,hit) && p.distanceTo(hit)<=p.distanceTo(q)) return true
  }
  return false
}

try {
  const load = name => server.ssrLoadModule('/src/scene/'+name+'.ts')
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const {loader:engine} = await load('engine')
  engine.loadAsync = async url => {
    const data = await readFile('public'+url)
    return loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'')
  }
  const {loadPlayer} = await load('player')
  const player = await loadPlayer()
  const {bag} = await load('cast'), {rollCase} = await load('arrival')
  const {rackStraps} = await load('rack'), {cycle} = await server.ssrLoadModule('/src/people.ts')
  const bike = cycle(), luggage = bag(), root = luggage.root
  luggage.retract(1)
  const handBounds = new Box3().setFromObject(root,true)
  const useRack = rackStraps(root)
  assert.ok(handBounds.equals(new Box3().setFromObject(root,true)))
  rollCase(root,bike.g,0,0,1/60,()=>0,true,false,true)
  useRack(true)
  const harness = root.getObjectByName('RackStraps')
  assert.ok(harness?.isMesh && !Array.isArray(harness.material))
  useRack(true)
  assert.equal(root.children.filter(o=>o.name==='RackStraps').length,1)
  root.updateMatrixWorld(true)
  bike.g.updateMatrixWorld(true)
  const belt = triangles(harness)
  assert.ok(belt.length<2000)
  for (const {tri} of belt) assert.ok(tri.getArea()>0)
  for (const piece of ['SpinnerBody','SpinnerHandle']) {
    for (const a of triangles(root.getObjectByName(piece))) {
      for (const b of belt) {
        if (a.bound.intersectsBox(b.bound) && (crosses(a.tri,b.tri) || crosses(b.tri,a.tri))) {
          assert.fail(piece+' meets webbing at '+hit.clone().sub(root.position).toArray())
        }
      }
    }
  }

  const carrier = bike.g.children.find(o=>o.isMesh && o.geometry.attributes.color)
  const down = new Raycaster(new Vector3(),new Vector3(0,-1,0),0,.01)
  const shell = root.getObjectByName('SpinnerBody'), p = new Vector3()
  const patches = new Set()
  for (let i=0; i<shell.geometry.attributes.position.count; i++) {
    shell.getVertexPosition(i,p).applyMatrix4(shell.matrixWorld)
    if (p.y>=root.position.y+.003) continue
    down.ray.origin.copy(p)
    down.ray.origin.y+=.002
    const [face] = down.intersectObject(carrier,false)
    assert.ok(face && Math.abs(face.point.y-root.position.y)<.0001,'caster supported')
    patches.add(Math.sign(p.x)+','+Math.sign(p.z-root.position.z))
  }
  assert.equal(patches.size,4)
  const envelope = new Box3().setFromObject(harness,true)
  const tyre = new Box3().setFromObject(bike.wheels[0],true)
  const tyreGap = envelope.min.y - tyre.max.y
  assert.ok(tyreGap>.025 && tyreGap<.033)
  const mesh = player.root.getObjectByName('Arrival_Near')
  let clearance=Infinity
  for (let i=0; i<12; i++) {
    player.pose(i/60,1/60,4.55,false,false,i*Math.PI/6)
    player.root.updateMatrixWorld(true)
    for (let j=0; j<mesh.geometry.attributes.position.count; j++) {
      mesh.getVertexPosition(j,p).applyMatrix4(mesh.matrixWorld)
      if (p.y>envelope.min.y && p.y<envelope.max.y && p.x>envelope.min.x && p.x<envelope.max.x)
        clearance=Math.min(clearance,p.z-envelope.max.z)
    }
  }
  assert.ok(clearance>.003 && clearance<.075)
  const local = harness.matrixWorld.clone()
  for (const pitch of [-.2,0,.2]) {
    bike.g.rotation.set(pitch,1.24,0,'YXZ')
    bike.g.position.set(1.7,.5,-1.9)
    rollCase(root,bike.g,0,0,1/60,()=>0,true,false,false)
    root.updateMatrixWorld(true)
    const actual = bike.g.matrixWorld.clone().invert().multiply(harness.matrixWorld)
    assert.ok(actual.elements.every((x,i)=>Math.abs(x-local.elements[i])<1e-6))
  }
  useRack(false)
  assert.equal(harness.parent,null)
  root.position.set(0,0,0)
  root.rotation.set(0,0,0)
  assert.ok(handBounds.equals(new Box3().setFromObject(root,true)))
  console.log({rackTriangles:belt.length,tyreGap,clearance,casters:patches.size})
} finally {await server.close()}
