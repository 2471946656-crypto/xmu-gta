// Evaluate the packed skinned actors with the production IK, without a WebGL context.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Ray, Triangle, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { createServer } from 'vite'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const server = await createServer({
  configFile: false, envDir: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [{
    name: 'grip-surface',
    load(id) {
      if (id.endsWith('/src/scene/engine.ts'))
        return "import {PerspectiveCamera} from 'three';export const cam=new PerspectiveCamera(),loader={}"
    },
  }],
})

// PalmGrip is an IK target. Sample the actual skinned hand surface relative
// to RailGrip in millimetres. The grip tapers from 14 to 13 mm at either end
// of its straight section (art/source/cast_luggage.py).
function surface(root, grip) {
  let mesh
  root.traverseVisible(o => { if (o.isSkinnedMesh && o.name.endsWith('_Near')) mesh = o })
  const { index, attributes: { skinIndex, position } } = mesh.geometry
  const vertices = [], triangles = []
  let depth = -Infinity, contacts = 0, under = 0, samples = 0
  for (let i = 0; i < position.count; i++) {
    const bone = mesh.skeleton.bones[skinIndex.getX(i)].name
    if (!/_(Hand|Curl|Fold|Thumb)L$/.test(bone)) continue
    const p = grip.worldToLocal(mesh.getVertexPosition(i, new Vector3()).applyMatrix4(mesh.matrixWorld)).multiplyScalar(1000)
    vertices[i] = p
    if (Math.abs(p.x) > 68) continue
    const radius = 14 - Math.max(0, Math.abs(p.x) - 43) / 25
    const overlap = radius - Math.hypot(p.y,p.z)
    samples++
    depth = Math.max(depth, overlap)
    if (Math.abs(overlap) <= 3) {
      contacts++
      if (p.y < 0) under++
    }
  }
  for (let i = 0; i < index.count; i += 3) {
    const a = vertices[index.getX(i)], b = vertices[index.getX(i + 1)], c = vertices[index.getX(i + 2)]
    if (a && b && c) triangles.push({ tri:new Triangle(a,b,c), box:new Box3().setFromPoints([a,b,c]) })
  }
  return { triangles, stats: { depth, contacts, under, samples } }
}

const ray = new Ray(), hit = new Vector3()
function crosses(a,b) {
  for (const [p,q] of [[a.a,a.b],[a.b,a.c],[a.c,a.a]]) {
    ray.origin.copy(p)
    ray.direction.subVectors(q,p).normalize()
    if (ray.intersectTriangle(b.a,b.b,b.c,false,hit) && p.distanceTo(hit) < p.distanceTo(q)) return true
  }
  return false
}

function intersections(left, right) {
  let count = 0
  const box = new Box3()
  for (const b of right) box.union(b.box)
  for (const a of left) if (box.intersectsBox(a.box)) {
    for (const b of right) if (a.box.intersectsBox(b.box) && (crosses(a.tri,b.tri) || crosses(b.tri,a.tri))) count++
  }
  return count
}

try {
  const load = name => server.ssrLoadModule('/src/scene/' + name + '.ts')
  const { loader: engine } = await load('engine')
  engine.loadAsync = async url => {
    const b = await readFile('public' + url)
    return loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')
  }
  const { loadPlayer } = await load('player')
  const { human, bag } = await load('cast')
  const player = await loadPlayer()
  assert.ok(player.root.getObjectByName('Arrival_Near'))
  const { beginHandoff } = await load('handoff')
  const { root:box, grip, retract } = bag()
  retract(.039/.298)
  const level = () => 0, dt = 1 / 60
  for (const id of [0,1,8]) {
    const helper = human(id,'volunteer')
    helper.root.position.set(1.02,0,1.26)
    helper.root.rotation.y = Math.PI
    box.position.set(.414,0,-.32)
    let time = 0
    for (const returning of [false,true]) {
      const run = beginHandoff(id,returning,player.root,helper.root,box,grip,level,()=>false,false)
      assert.ok(run)
      let held = 0, peak = 0, minimum = Infinity
      for (let frame = 0; frame < 300 && !run.done; frame++) {
        run.update(dt,false)
        assert.ok(!run.failed)
        const motion = { reset:time===0, turn:0, gaze:.64*run.hands.attention, vertical:0, air:0 }
        player.pose(time,dt,0,false,!!run.hands.player,undefined,run.hands.player,motion)
        helper.pose(time,run.speed,false,!!run.hands.helper,undefined,run.hands.helper,motion)
        time += dt
        run.afterPose(dt)
        // Only test firm contact here. The receiver first has to close
        // their fingers. handoff.mjs checks continuous support in transit.
        if (!run.hands.player || !run.hands.helper) continue
        const actors = [player,helper]
        const inPlace = actors.every((actor,i) => {
          const palm = actor.root.getObjectByName('PalmGrip')
          const p = grip.worldToLocal(palm.getWorldPosition(new Vector3()))
          return p.distanceTo(new Vector3(i ? .046 : -.046,0,0)) < .0001
        })
        if (!inPlace) continue
        const hands = actors.map(actor => {
          actor.root.updateMatrixWorld(true)
          return surface(actor.root,grip)
        })
        const overlaps = intersections(hands[0].triangles,hands[1].triangles)
        assert.equal(overlaps,0,'intersecting hand triangles')
        for (const { stats } of hands) {
          peak = Math.max(peak,stats.depth)
          minimum = Math.min(minimum,stats.contacts)
          assert.ok(stats.depth < 4, 'allow at most 4 mm of soft tissue compression')
          assert.ok(stats.contacts > .04*stats.samples, 'hand resting on the grip')
          assert.ok(stats.under > 0, 'fingers curled under the bar')
        }
        held++
      }
      console.log({id,returning,held,peak,minimum})
      assert.ok(run.done && held >= 10)
    }
  }
} finally {
  await server.close()
}
