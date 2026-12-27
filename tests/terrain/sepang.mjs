import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { createServer } from 'vite'
const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
try {
  const { floor, obstruction, stops, plans, palms } = await server.ssrLoadModule('/src/scene/sepangSite.ts')
  const { malaysiaLand: land } = await server.ssrLoadModule('/src/scene/malaysiaTerrain.ts')
  const { pathDistance } = await server.ssrLoadModule('/src/scene/sepangPaths.ts')
  for (let i = 0; i <= 100; i++) {
    assert(pathDistance(22.8 + 1.6 * i / 100, -9.6 + 13.9 * i / 100) < -1.5)
    assert(pathDistance(348, 311 + i * 0.19) < -1.5)
    assert(pathDistance(348 + i * 0.49, 330) < -1.5)
  }
  assert(pathDistance(375, 320) > 0)
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const failures = []
  const models = []
  let tested = 0,
    steps = 0,
    maxError = 0
  for (const [label, x, z] of stops) {
    if (obstruction(x, z)) failures.push([label, 'blocked', obstruction(x, z)])
    if (!Number.isFinite(floor(x, z))) failures.push([label, 'floor'])
  }
  for (const [index, file] of ['CentralAxis', 'LifeDorms', 'AcademicSports'].entries()) {
    const bytes = await readFile('public/my/' + file + '.glb')
    const { scene } = await gltf.parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
      '',
    )
    scene.updateMatrixWorld(true)
    models.push(scene)
    const probe = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 0.56)
    for (const [name, x, z, y] of plans[index].labels) {
      if (name === 'XMUM') continue
      const raised = plans[index].stairs.find(([, b]) => b === z)
      const ground = land.height(x + 0.8, z)
      const expected = ground + (raised?.[3] ?? 0) * 0.15 + 0.04
      if (Math.abs(expected - y + 3.68) > 0.08) failures.push([name, 'ground', expected, y - 3.68])
      // At the centre of the covered gallery, clear of columns and window sills.
      probe.ray.origin.set(x + 1.65, expected + 0.22, z + 1)
      const top = probe.intersectObject(scene, true)[0]?.point.y
      if (!Number.isFinite(top) || Math.abs(top - expected) > 0.025)
        failures.push([name, 'gallery', top, expected])
      tested++
    }
    for (const [a, b, sign, n] of plans[index].stairs) {
      for (let j = 0; j < n; j++)
        for (const offset of [-8, -5, -2, 2, 5, 8]) {
          const x = a + sign * (j + 0.5) * 0.4,
            z = b + offset
          const y = floor(x, z)
          probe.ray.origin.set(x, y + 0.17, z)
          const top = probe.intersectObject(scene, true)[0]?.point.y
          const err = Math.abs(top - y)
          if (!Number.isFinite(top) || err > 0.008) failures.push(['tread', x, z, y, top])
          maxError = Math.max(maxError, err)
          steps++
        }
    }
  }
  const { groundTiles, sepangBatches } = await server.ssrLoadModule('/src/scene/sepangBatches.ts')
  const tiles = groundTiles(new T.MeshStandardMaterial()).children
  const { position, normal, edges } = tiles[0].geometry.attributes
  const covered = new Uint8Array(600 * 600)
  const v = new T.Vector3()
  for (const { geometry, receiveShadow } of tiles) {
    assert(receiveShadow)
    assert.equal(geometry.attributes.position, position)
    assert.equal(geometry.attributes.normal, normal)
    assert.equal(geometry.attributes.edges, edges)
    const indices = geometry.index.array
    for (let j = 0; j < indices.length; j += 6) {
      const a = indices[j]
      const x = a % 601,
        z = Math.floor(a / 601)
      assert(x < 600 && z < 600)
      assert.equal(covered[z * 600 + x]++, 0)
      assert(
        indices[j + 1] === a + 601 &&
          indices[j + 2] === a + 1 &&
          indices[j + 3] === a + 601 &&
          indices[j + 4] === a + 602 &&
          indices[j + 5] === a + 1,
      )
      for (const i of [a, a + 1, a + 601, a + 602])
        assert(geometry.boundingSphere.distanceToPoint(v.fromBufferAttribute(position, i)) < 1e-8)
    }
  }
  assert(covered.every((cell) => cell === 1))

  const kit = await readFile('public/XmuKit.glb')
  const { scene } = await gltf.parseAsync(
    kit.buffer.slice(kit.byteOffset, kit.byteOffset + kit.byteLength),
    '',
  )
  const batch = sepangBatches([...models, scene], () => {})
  const original = scene.getObjectByName('Kit_Tree_Palm_Stem')
  const fromKit = original.matrixWorld.clone().invert()
  const matrix = new T.Matrix4()
  for (const [label, x, z] of [...stops, stops[0]]) {
    const camera = new T.Vector3(x, floor(x, z) + 1.75, z)
    batch.update(camera)
    const seen = new Set()
    let fronds = 0,
      near = 0
    for (const o of batch.root.children) {
      const name = o.material.name
      assert(o.receiveShadow && o.castShadow)
      if (!o.visible) {
        assert(['KitPalm', 'CampusAlu', 'SepangTeak'].includes(name))
        if (name !== 'KitPalm') assert(o.boundingSphere.distanceToPoint(camera) >= 210)
        continue
      }
      if (name === 'kit-palm-frond') fronds += o.count
      if (name !== 'KitPalm') continue
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, matrix)
        if (o.geometry === original.geometry) {
          matrix.multiply(fromKit)
          near++
        }
        v.setFromMatrixPosition(matrix)
        const tree = palms.findIndex(([a, b]) => Math.hypot(v.x - a, v.z - b) < 0.001)
        assert(tree >= 0 && !seen.has(tree))
        seen.add(tree)
        const [a, b] = palms[tree]
        assert(Math.abs(v.y - floor(a, b) + 0.045) < 0.001)
      }
    }
    assert.equal(fronds, palms.length)
    assert.equal(seen.size, palms.length)
    if (label === stops[0][0]) assert(near > 0 && near < palms.length)
  }
  // Exercise both sides of the hysteresis bands. Use the nearest point on
  // each batch's sphere, just as the runtime does when a group spans a street.
  for (const [name, limit] of [
    ['KitPalm', 82],
    ['CampusAlu', 210],
  ]) {
    const close = batch.root.children.find(
      (o) =>
        o.material.name === name && (name === 'KitPalm' ? o.geometry === original.geometry : !o.visible),
    )
    assert(close)
    const { center, radius } = close.boundingSphere
    for (const [offset, active] of [
      [-1, true],
      [6, true],
      [13, false],
      [6, false],
      [-1, true],
    ]) {
      batch.update(center.clone().add(new T.Vector3(radius + limit + offset, 0, 0)))
      assert.equal(close.visible, active)
    }
  }
  console.log({
    tiles: tiles.length,
    tested,
    steps,
    maxError,
    palms: palms.length,
    failures: failures.slice(0, 20),
  })
  assert.equal(failures.length, 0)
  assert.ok(tested >= 30 && steps >= 260 && palms.length >= 10)
} finally {
  await server.close()
}
