import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Box3, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

const bytes = await readFile(new URL('../public/veh/Shuttle.glb', import.meta.url))
const { scene } = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
const near = scene.getObjectByName('Shuttle_Near')
const far = scene.getObjectByName('Shuttle_Far')
const bounds = (node) => new Box3().setFromObject(node, true)
// Test decoded vertices in metres, allowing 1 mm for position quantization.
const grounded = (node) => assert.ok(Math.abs(bounds(node).min.y) < 0.001, node.name)

test('packed shuttle keeps its clearance, glazing, lights and cheaper distant silhouette', () => {
  assert.ok(near && far)
  grounded(near)
  grounded(far)
  const size = bounds(near).getSize(new Vector3())
  assert.ok(size.distanceTo(new Vector3(4.8, 2.25, 1.96)) < 0.15, size.toArray().join(', '))
  const surfaces = new Map()
  near.traverse((o) => {
    if (o.isMesh) surfaces.set(o.material.name, o)
  })
  const glass = surfaces.get('Shuttle_Glass')?.material
  assert.ok(glass?.transparent && glass.opacity > 0 && glass.opacity < 1)
  assert.ok(surfaces.has('Shuttle_LED'))
  assert.ok(bounds(surfaces.get('Shuttle_Head')).max.x > 2)
  assert.ok(bounds(surfaces.get('Shuttle_Tail')).min.x < -2)

  function triangles(root) {
    let count = 0
    root.traverse((o) => {
      if (o.isMesh) count += (o.geometry.index ?? o.geometry.attributes.position).count / 3
    })
    return count
  }
  const low = triangles(far)
  assert.ok(low > 0 && low < triangles(near) / 2)
})

test('each wheel rolls about its hub and stays grounded through front steering', () => {
  const model = near.clone()
  for (const id of ['FL', 'FR', 'RL', 'RR']) {
    const front = id[0] === 'F'
    const hub = new Vector3(front ? 1.55 : -1.55, 0.285, id[1] === 'L' ? -0.65 : 0.65)
    const wheel = model.getObjectByName('Wheel_' + id)
    assert.ok(wheel && !wheel.isMesh, id)
    grounded(wheel)
    assert.ok(wheel.getWorldPosition(new Vector3()).distanceTo(hub) < 0.001, id)
    assert.ok(Math.abs(bounds(wheel).max.y - 0.57) < 0.001, id)
    if (front) {
      assert.equal(wheel.parent.name, 'Steer_' + id)
      wheel.parent.rotateY(Math.PI / 6)
    }
    wheel.rotateZ(Math.PI / 2)
    model.updateMatrixWorld(true)
    const angle = front ? Math.PI / 6 : 0
    const axis = new Vector3(Math.sin(angle), 0, Math.cos(angle))
    assert.ok(wheel.getWorldDirection(new Vector3()).dot(axis) > 0.999, id)
    grounded(wheel)
    assert.ok(wheel.getWorldPosition(new Vector3()).distanceTo(hub) < 0.001, id)
  }
})

test('the four right-hand gates swing out around fixed hinges on the platform side', () => {
  const model = near.clone()
  for (const [i, x] of [0.67, -0.3, -1.27, -2.176].entries()) {
    const hinge = model.getObjectByName('Hinge_' + (i + 1))
    const door = model.getObjectByName('HalfDoor_' + (i + 1))
    assert.ok(hinge && !hinge.isMesh && door?.parent === hinge, 'gate ' + (i + 1))
    const pin = new Vector3(x, 0.852, 0.774)
    assert.ok(hinge.getWorldPosition(new Vector3()).distanceTo(pin) < 0.001, hinge.name)
    const closed = bounds(door)
    assert.ok(closed.max.x > x + 0.8 && closed.max.z < pin.z + 0.03, door.name)
    hinge.rotateY(-Math.PI / 2)
    model.updateMatrixWorld(true)
    const open = bounds(door)
    assert.ok(open.max.z > pin.z + 0.8 && open.max.x < x + 0.15, door.name)
    assert.ok(Math.abs(open.min.y - closed.min.y) < 0.001, door.name)
  }
})
