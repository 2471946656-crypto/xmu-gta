// Evaluate the packed skinned actors with the production IK, without a WebGL context.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Matrix4, Ray, Triangle, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { createServer } from 'vite'
import { contactParts, handoffPairs } from './contactSamples.mjs'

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
function hand(root) {
  const palm = root.getObjectByName('PalmGrip')
  const side = palm.parent.userData.contactRegion?.at(-1) ?? palm.parent.name.at(-1)
  assert.ok(side === 'L' || side === 'R')
  const parts = [], triangles = [], bounds = new Box3(), worldToGrip = new Matrix4()
  for (const { mesh, indices } of contactParts(root, 'hand', side)) {
    const { index, attributes: { position } } = mesh.geometry
    const vertices = [], samples = []
    parts.push({ mesh, samples, transform:new Matrix4() })
    for (const i of indices) {
      vertices[i] = new Vector3()
      samples.push({ i, p:vertices[i] })
    }
    const at = i => vertices[index ? index.getX(i) : i]
    for (let i = 0; i < (index?.count ?? position.count); i += 3) {
      const a = at(i), b = at(i+1), c = at(i+2)
      if (a && b && c) triangles.push({ tri:new Triangle(a,b,c), box:new Box3() })
    }
  }
  assert.ok(triangles.length, 'missing hand surface')
  return grip => {
    root.updateMatrixWorld(true)
    let depth = -Infinity, bend = -Infinity, contacts = 0, under = 0, count = 0
    grip.updateWorldMatrix(true,false)
    bounds.makeEmpty()
    worldToGrip.copy(grip.matrixWorld).invert()
    for (const {mesh,samples,transform} of parts) {
      assert.ok(mesh.visible, 'sampling hidden hand surface '+mesh.name)
      transform.multiplyMatrices(worldToGrip,mesh.matrixWorld)
      for (const {i,p} of samples) {
        mesh.getVertexPosition(i,p).applyMatrix4(transform).multiplyScalar(1000)
        bounds.expandByPoint(p)
        const x = Math.abs(p.x)
        if (x > 68) {
          // Capsule approximation at each swept elbow, in grip coordinates.
          const u = Math.max(0, Math.min(1, ((x-68)*9-p.y*6)/117))
          const v = Math.max(0, Math.min(1, ((x-77)*2-(p.y+6)*12)/148))
          bend = Math.max(bend,
            13-u-Math.hypot(x-68-u*9,p.y+u*6,p.z),
            12-Math.hypot(x-77-v*2,p.y+6+v*12,p.z))
          continue
        }
        const radius = 14 - Math.max(0, x - 43) / 25
        const overlap = radius - Math.hypot(p.y,p.z)
        count++
        depth = Math.max(depth, overlap)
        if (Math.abs(overlap) <= 3) {
          contacts++
          if (p.y < 0) under++
        }
      }
    }
    return { triangles, bounds, stats: { depth, bend, contacts, under, samples:count } }
  }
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

function intersects(left, right) {
  const overlap = left.bounds.clone().intersect(right.bounds)
  if (overlap.isEmpty()) return false
  const inRange = ({tri,box}) => box.setFromPoints([tri.a,tri.b,tri.c]).intersectsBox(overlap)
  const candidates = right.triangles.filter(inRange)
  for (const a of left.triangles) if (inRange(a)) {
    for (const b of candidates) {
      if (a.box.intersectsBox(b.box) && (crosses(a.tri,b.tri) || crosses(b.tri,a.tri))) return true
    }
  }
  return false
}

try {
  const load = name => server.ssrLoadModule('/src/scene/' + name + '.ts')
  const { loader: engine } = await load('engine')
  engine.loadAsync = async url => {
    const b = await readFile('public' + url)
    return loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')
  }
  const pairs = await handoffPairs(load)
  const { beginHandoff } = await load('handoff')
  const { gripYaw } = await load('arrival')
  const level = () => 0
  let frames = 0, plain = 0, bend = 0, jobs = 0
  for (const hz of [20,60,144]) for (const { index, rig, player, helper, box, grip } of pairs) {
    const dt = 1/hz
    helper.root.position.set(1.02,0,1.26)
    helper.root.rotation.y = Math.PI
    box.position.set(.414,0,-.32)
    let time = 0
    const probe = [hand(player.root), hand(helper.root)]
    for (const returning of [false,true]) {
      const run = beginHandoff(index,returning,player.root,helper.root,box,grip,level,()=>false,false)
      assert.ok(run)
      let firstContact, held = 0, peak = 0, minimum = Infinity
      const phases = new Set()
      for (let frame = 0; frame < 5*hz && !run.done; frame++) {
        run.update(dt,false)
        assert.ok(!run.failed)
        const motion = { handoff:run.hands, reset:time===0, turn:0, gaze:.64*run.hands.attention, vertical:0, air:0 }
        player.pose(time,dt,0,false,!!run.hands.player,undefined,run.hands.player,{...motion,railYaw:gripYaw(player.root,grip)})
        helper.pose(time,run.speed,false,!!run.hands.helper,undefined,run.hands.helper,{...motion,railYaw:gripYaw(helper.root,grip)})
        time += dt
        const committed = run.afterPose(dt)
        const hands = probe.map(fn=>fn(grip))
        const context = [hz,index,rig,returning,frame,run.hands.phase].join(' ')
        phases.add(run.hands.phase)
        frames++
        assert.ok(!intersects(...hands),'intersecting hands '+context)
        for (const {stats} of hands) {
          plain = Math.max(plain,stats.depth)
          bend = Math.max(bend,stats.bend)
          assert.ok(stats.depth < 4 && stats.bend < 4,'rail penetration '+context+' '+JSON.stringify(stats))
        }
        const actors = [player,helper]
        const inPlace = run.hands.player && run.hands.helper && actors.every((actor,i) => {
          const palm = actor.root.getObjectByName('PalmGrip')
          const p = grip.worldToLocal(palm.getWorldPosition(new Vector3()))
          return p.distanceTo(new Vector3(i ? .046 : -.046,0,0)) < .0001
        })
        if (!inPlace) {
          assert.ok(!committed, 'transfer without both hands in place '+context)
          firstContact = undefined
          continue
        }
        for (const { stats } of hands) {
          peak = Math.max(peak,stats.depth)
          minimum = Math.min(minimum,stats.contacts)
          assert.ok(stats.contacts > .04*stats.samples, 'hand resting on the grip')
          assert.ok(stats.under > 0, 'fingers curled under the bar')
        }
        firstContact ??= frame
        if (committed) held = (frame-firstContact)*dt
      }
      assert.deepEqual([...phases],['walk','present','share','release','withdraw'])
      assert.ok(run.done && held >= .2-1e-9,JSON.stringify({hz,index,rig,returning,held,peak,minimum}))
      jobs++
    }
  }
  assert.equal(jobs,24)
  console.log('Deformed grip surface (mm)',{ jobs, frames, plain, bend })
} finally {
  await server.close()
}
