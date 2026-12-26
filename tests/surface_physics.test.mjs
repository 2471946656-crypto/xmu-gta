import test from 'node:test'
import assert from 'node:assert/strict'
import {
  axleOffsets,
  slabPitch,
  slabRipple,
  registerSpeedBump,
  bumpHeight,
  wheel,
} from '../src/scene/surface_physics.ts'
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} vs ${b}`)
test('6 courses per granite tile, moving wheels only', () => {
  near(6 * slabPitch, 3.58)
  near(slabRipple(1, -18, 5), slabRipple(1, -18 + slabPitch, 5))
  for (const [x, z, v] of [
    [0, -10, 0],
    [0, -1, 5],
    [0, -361, 5],
    [6, -5, 5],
  ])
    near(slabRipple(x, z, v), 0)
  assert.ok(Math.abs(slabRipple(0, -18, 6)) > Math.abs(slabRipple(0, -18, 1)))
})
test('circular profile is bounded, rotation and disposal are local', () => {
  assert.throws(() => registerSpeedBump({ x: 0, z: 1, heading: 0, width: NaN }))
  const a = registerSpeedBump({ x: 0, z: -27.5, heading: 0, width: 11 })
  const b = registerSpeedBump({ x: 3, z: -32, heading: Math.PI / 2, width: 5 })
  near(bumpHeight(0, -27.5), 0.055)
  near(bumpHeight(5.51, -27.5), 0)
  near(bumpHeight(0, -27.7), 0)
  near(bumpHeight(0, -27.6), bumpHeight(0, -27.4))
  near(bumpHeight(3, -30), 0.055)
  near(bumpHeight(3.21, -32), 0)
  a()
  a()
  near(bumpHeight(0, -27.5), 0)
  near(bumpHeight(3, -30), 0.055)
  b()
  near(bumpHeight(3, -30), 0)
})
test('both directions, two speeds, crest crossed between frames, no teleport hit', () => {
  const clear = registerSpeedBump({ x: 0, z: -62.5, heading: 0, width: 11 })
  function cross(v) {
    const sample = wheel()
    const pos = (i) => sample(0, -62.5 + i * v * 0.05, v, 0.05)
    near(pos(-0.5).hit, 0)
    const { hit } = pos(0.5)
    near(pos(1.5).hit, 0)
    near(sample(0, -10, v, 0.05).hit, 0)
    return hit
  }
  assert.ok(cross(7.6) > cross(1))
  near(cross(-6), cross(6))
  const sample = wheel()
  sample(0, -11 * slabPitch + 0.01, 3, 1 / 60)
  assert.ok(sample(0, -11 * slabPitch - 0.01, 3, 1 / 60).seam > 0)
  clear()
})

test('all 13 packed masters are grounded, bump matches the tyre curve including anchor rows', async (t) => {
  const { readFile } = await import('node:fs/promises')
  const { Box3, Raycaster, Vector3 } = await import('three')
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js')
  const { MeshoptDecoder } = await import('three/examples/jsm/libs/meshopt_decoder.module.js')
  const bytes = await readFile(new URL('../public/XmuKit.glb', import.meta.url))
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
  scene.updateMatrixWorld(true)
  assert.equal(scene.children.length, 13)
  for (const root of scene.children) {
    assert.equal(root.position.length(), 0)
    assert.ok(Math.abs(new Box3().setFromObject(root, true).min.y) < 0.00015, root.name)
  }
  const bump = scene.getObjectByName('Kit_SpeedBump')
  t.after(registerSpeedBump({ x: 0, z: 0, width: 1, heading: 0 }))
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0))
  for (const x of [-0.409, -0.36, -0.16, 0.16, 0.36, 0.409]) {
    for (let i = -199; i <= 199; i++) {
      const z = i * 0.001
      ray.ray.origin.set(x, 1, z)
      const [hit] = ray.intersectObject(bump, true)
      assert.ok(
        hit && Math.abs(hit.point.y - bumpHeight(x, z)) < (Math.abs(x) > 0.4 ? 0.001 : 0.00008),
        x + ',' + z,
      )
    }
  }
})

test('rolling tyres clear the entire arch, including pitched approaches', (t) => {
  t.after(registerSpeedBump({ x: 0, z: 0, heading: 0, width: 1 }))
  for (const [r, hub, base] of [[0.338, 0.338, 0.55], [0.335, 0.34, 1.39]]) {
    const sample = wheel(r)
    for (let i = -300; i <= 300; i++) {
      const z = i / 1000
      const height = q => bumpHeight(0, z + q - base, r)
      const { front, rear, drop } = axleOffsets(base, hub, height)
      const lift = sample(0, z + front - base, 0, 1 / 60).lift
      const sin = (lift - height(rear)) / (2 * base)
      const cos = Math.sqrt(1 - sin * sin)
      assert.ok(Math.abs(front - (base * cos - hub * sin)) < 0.00001)
      near(lift, height(front))
      assert.ok(Math.abs(drop - hub * (1 - cos)) < 0.00001)
      for (let j = -200; j <= 200; j += 2) {
        const dz = j / 1000 - (z + front - base)
        const dy = r + lift - bumpHeight(0, j / 1000)
        assert.ok(dz * dz + dy * dy >= r * r - 1e-10)
      }
    }
  }
})

test('an exact crest arrival triggers once from either side', (t) => {
  t.after(registerSpeedBump({ x: 0, z: 0, heading: 0, width: 1 }))
  for (const dir of [-1, 1]) {
    const sample = wheel()
    sample(0, dir * 0.02, 2, 1/60)
    assert.ok(sample(0, 0, 2, 1/60).hit > 0)
    near(sample(0, -dir * 0.02, 2, 1/60).hit, 0)
  }
})
