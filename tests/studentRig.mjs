// Decode production GLBs and use the actual skeleton solver; no browser or GPU required.
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { Vector3 } from 'three'
import { readFile } from 'node:fs/promises'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { dribbleHeight } from '../src/scene/studentRoutes.ts'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [
    {
      name: 'student-rig-test',
      load(id) {
        if (id.endsWith('/scene/engine.ts'))
          return `
   import {PerspectiveCamera} from 'three'
   export const cam=new PerspectiveCamera(),loader={}
  `
      },
    },
  ],
})
try {
  const load = (name) => server.ssrLoadModule('/src/scene/' + name + '.ts')
  const { loader, cam } = await load('engine')
  const parser = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  loader.loadAsync = async (url) => {
    const b = await readFile('public' + url)
    return parser.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')
  }
  const { loadTransport, cycle, scooter } = await load('transport')
  const { loadCast, classmate } = await load('cast')
  const [{ scene }] = await Promise.all([
    loader.loadAsync('/npc/Students.glb'),
    loadTransport(),
    loadCast(),
  ])
  for (const name of [
    'Basketball',
    'Cap',
    'Headphones',
    'Helmet',
    'Phone',
    'Textbooks',
    'Umbrella',
  ]) {
    const mesh = scene.getObjectByName(name)
    assert.ok(mesh.isMesh && mesh.geometry.attributes.color, name)
  }
  for (const period of [0.77, 0.788, 0.806, 0.824]) {
    assert.equal(dribbleHeight(period, period), 0.12)
    assert.ok(dribbleHeight(period / 2, period) > 0.84)
  }
  // Each character must be able to respond independently. Exercise the
  // shipped skin, including the six facial joints and articulated lower jaw.
  for (const tag of ['DayA', 'DayB', 'QuadA', 'QuadB', 'TrackA', 'TrackB']) {
    const rig = scene.getObjectByName(tag + '_Rig')
    const skin = rig.getObjectByName(tag + '_Near')
    for (const name of ['Jaw', 'EyeL', 'EyeR', 'BrowL', 'BrowR', 'SmileL', 'SmileR']) {
      const joint = rig.getObjectByName(tag + '_' + name)
      assert.ok(joint?.isBone)
      const index = skin.skeleton.bones.indexOf(joint)
      const { skinIndex, skinWeight } = skin.geometry.attributes
      assert.ok(
        skinIndex.array.some((value, i) => value === index && skinWeight.array[i] > 0),
        tag + name,
      )
    }
  }
  const conversation = classmate(91, scene)
  const joint = (name) =>
    conversation.rig.getObjectByName(conversation.rig.name.replace('_Rig', '_' + name))
  const lips = joint('SmileL').position.clone(),
    hand = joint('HandR').getWorldPosition(new Vector3())
  let opened = 0
  for (let i = 0; i <= 60; i++) {
    const reply = i < 40 ? 1 : 0
    conversation.pose(i / 60, 0, false, false, undefined, undefined, {
      turn: 0,
      air: 0,
      vertical: 0,
      gaze: 0.6 * reply,
      reply,
    })
    opened = Math.max(opened, joint('Jaw').rotation.x)
    if (i === 30) {
      assert.ok(joint('SmileL').position.distanceTo(lips) > 0.003)
      assert.ok(joint('HandR').getWorldPosition(new Vector3()).distanceTo(hand) > 0.22)
      assert.ok(Math.abs(conversation.head.rotation.y) > 0.19)
    }
  }
  assert.ok(opened > 0.06 && joint('Jaw').rotation.x === 0)
  assert.ok(joint('SmileL').position.distanceTo(lips) < 0.001)
  const pos = new Vector3()
  let minY = 1,
    maxY = -1,
    contacts = 0,
    maxHand = 0,
    maxRest = 0
  for (const [id, speed] of [
    [72, 3.12],
    [79, 2.9],
  ]) {
    const actor = classmate(id, scene, true)
    const meshes = []
    actor.root.traverse((o) => {
      if (o.isSkinnedMesh) meshes.push(o)
    })
    assert.equal(meshes.length, 3)
    for (const [z, kind] of [
      [40, 'Far'],
      [10, 'Middle'],
      [1, 'Near'],
    ]) {
      cam.position.z = z
      actor.pose(0, speed, false, false)
      assert.equal(meshes.filter((o) => o.visible).length, 1)
      assert.ok(meshes.find((o) => o.visible).name.endsWith(kind))
    }
    const near = meshes.find((o) => o.visible)
    const feet = []
    const attr = near.geometry.attributes.position
    for (let j = 0; j < attr.count; j++) if (attr.getY(j) < 0.06) feet.push(j)
    assert.ok(feet.length > 10)
    for (let f = 0; f < 120; f++) {
      actor.root.position.z = (speed * f) / 60
      cam.position.z = actor.root.position.z + 1
      actor.pose(f / 60, speed, false, false, undefined, undefined, {
        turn: 0,
        vertical: 0,
        air: 0,
        gaze: 0,
        ground: () => 0,
      })
      if (f === 40) {
        const fingers = actor.rig.getObjectByName(actor.rig.name.replace('_Rig', '_FoldL'))
        assert.ok(Math.abs(fingers.rotation.z) > 0.8)
      }
      actor.root.updateMatrixWorld(true)
      let bottom = Infinity
      for (const i of feet) {
        near.getVertexPosition(i, pos).applyMatrix4(near.matrixWorld)
        bottom = Math.min(bottom, pos.y)
      }
      if (bottom < 0.004) contacts++
      minY = Math.min(bottom, minY)
      maxY = Math.max(bottom, maxY)
    }
  }
  for (let i = 0; i < 12; i++) {
    const bike = i % 3 === 2,
      vehicle = bike ? cycle() : scooter(i),
      actor = classmate(i + 7, scene)
    const grip = actor.grip
    const right = actor.rig.getObjectByName(actor.rig.name.replace('_Rig', '_HandR'))
    const feet = ['R', 'L'].map((side) =>
      actor.rig.getObjectByName(actor.rig.name.replace('_Rig', '_Foot' + side)),
    )
    const pose = {
      turn: 0,
      gaze: 0,
      vertical: 0,
      air: 0,
      seat: vehicle.seat.position,
      grips: [new Vector3(), new Vector3()],
      rests: [new Vector3(), new Vector3()],
    }
    for (let f = 0; f < 72; f++) {
      vehicle.update({
        distance: f * 0.1,
        steer: f >= 36 ? 0.215 : 0,
        crank: (f * Math.PI) / 18,
        signal: 0,
        night: false,
        brake: false,
        mounted: true,
      })
      for (let j = 0; j < 2; j++) {
        vehicle.grips[j].getWorldPosition(pose.grips[j])
        vehicle.pedals[j].getWorldPosition(pose.rests[j])
        if (bike) pose.rests[j].y += 0.015
      }
      actor.pose(f / 60, 3.5, false, false, undefined, undefined, {
        ...pose,
        pedal: bike ? Math.cos((f * Math.PI) / 18) : 0,
        corner: f >= 36 ? 0.45 : 0,
      })
      maxHand = Math.max(maxHand, grip.getWorldPosition(pos).distanceTo(pose.grips[1]))
      pos.copy(grip.position)
      pos.x *= -1
      maxHand = Math.max(maxHand, right.localToWorld(pos).distanceTo(pose.grips[0]))
      for (let j = 0; j < 2; j++) {
        const joint = feet[j].getWorldPosition(pos)
        maxRest = Math.max(maxRest, Math.abs(joint.y - 0.088 * actor.rig.scale.y - pose.rests[j].y))
      }
    }
  }
  console.log({ minY, maxY, contacts, maxHand, maxRest })
  assert.ok(minY > -0.004 && maxY < 0.11 && contacts > 100)
  assert.ok(maxHand < 0.002 && maxRest < 0.003)
} finally {
  await server.close()
}
