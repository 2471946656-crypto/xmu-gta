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
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const failures = []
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
  console.log({ tested, steps, maxError, palms: palms.length, failures: failures.slice(0, 20) })
  assert.equal(failures.length, 0)
  assert.ok(tested >= 30 && steps >= 260 && palms.length >= 10)
} finally {
  await server.close()
}
