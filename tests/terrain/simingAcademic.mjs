// Siming Core Academic & Guoguang/North quarter (#77).
// Top-level verification: road immutability, InstancedMesh batching, weather states,
// stair-tread raycasts against packed GLB meshes, sloped grounding, and footprint coverage.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createServer } from 'vite'
import { Box3, Raycaster, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'

const server = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})

try {
  const load = (name) => server.ssrLoadModule('/src/scene/' + name + '.ts')
  const { loadTerrain, roads, walkLine, clearsRoads } = await load('simingTerrain')
  const { settleCore } = await load('simingCoreSite')
  const { settleCoast } = await load('simingCoastSite')
  const { furongHills } = await load('furongHills')
  const {
    academicBuildings,
    libraryPool,
    settleAcademic,
    academicObstacle,
    academicSurface,
    polySignedDistance,
  } = await load('simingAcademicSite')
  const { mountSimingAcademic } = await load('simingAcademic')

  // 1. Verify ZERO elevation drift on any road point after all district settlements.
  const terrain = await loadTerrain()
  const roadPoints = roads.flatMap((r) =>
    [...walkLine(r.points, 2)]
      .filter((p) => p.x > -140 && p.x < 530 && p.z > -90 && p.z < 760)
      .map(({ x, z }) => [x, z, terrain.ground(x, z)]),
  )
  settleCoast(terrain)
  settleCore(terrain)
  furongHills(terrain)
  settleAcademic(terrain)
  for (const [x, z, y] of roadPoints) {
    assert.equal(terrain.ground(x, z), y, `Road elevation mutated at [${x}, ${z}]`)
  }

  // 2. Verify all 69 building polygons clear roads >= 0.5 m and block an interior point.
  function interiorPoint(b) {
    if (polySignedDistance(b.cx, b.cz, b.poly) < -0.8) return [b.cx, b.cz]
    for (let x = b.minX + 1; x < b.maxX; x += 2) {
      for (let z = b.minZ + 1; z < b.maxZ; z += 2) {
        if (polySignedDistance(x, z, b.poly) < -1.0) return [x, z]
      }
    }
    return [b.cx, b.cz]
  }
  // 2. Verify all 69 building polygons clear roads >= 0.5 m along COMPLETE perimeter segments (0.5 m spacing).
  assert.equal(academicBuildings.length, 69)
  for (const b of academicBuildings) {
    const poly = b.poly
    for (let i = 0; i < poly.length; i++) {
      const [ax, az] = poly[i]
      const [bx, bz] = poly[(i + 1) % poly.length]
      const L = Math.hypot(bx - ax, bz - az)
      const segSteps = Math.max(1, Math.ceil(L / 0.5))
      for (let k = 0; k <= segSteps; k++) {
        const t = k / segSteps
        const px = ax + (bx - ax) * t
        const pz = az + (bz - az) * t
        assert.ok(clearsRoads(px, pz, 0.5), `${b.id} perimeter [${px.toFixed(2)}, ${pz.toFixed(2)}] encroaches road`)
      }
    }
    const [ix, iz] = interiorPoint(b)
    assert.equal(academicObstacle(ix, iz, 0.43), b.id, `${b.id} interior [${ix}, ${iz}] not blocked`)
  }
  assert.ok(libraryPool && academicObstacle(libraryPool.cx, libraryPool.cz, 0.43) === '水景池')

  // 3. Load packed GLB, mount instancing & check weather toggles + zero NaN bounds.
  const data = await readFile('public/sm/AcademicNorth.glb')
  const { scene } = await new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '')
  globalThis.document = { createElement: () => ({ getContext: () => ({ fillRect() {}, strokeRect() {}, fillText() {} }) }) }
  const weather = mountSimingAcademic(scene, [null, null, null])
  scene.updateMatrixWorld(true)

  let batches = 0
  let lamps = 0
  let plaques = 0
  let tileMats = 0
  for (const m of [0, 1, 2]) {
    weather(m)
    scene.traverse((o) => {
      if (o.isInstancedMesh && m === 0) batches++
      if (o.isMesh && m === 0) {
        const box = new Box3().setFromObject(o)
        assert.ok(
          Number.isFinite(box.min.x) && Number.isFinite(box.max.y) && Number.isFinite(box.max.z),
          `Non-finite bounds on ${o.name}`,
        )
      }
      if (o.material?.name === 'CampusLamp') {
        assert.equal(o.material.emissiveIntensity, m === 2 ? 2.35 : 0)
        lamps++
      }
      if (o.material?.name === 'AcademicLettering') {
        assert.equal(o.material.emissiveIntensity, m === 2 ? 1.13 : 0)
        plaques++
      }
      if (o.material?.name === 'CampusTiles' || o.material?.name === 'SimingCeladon') {
        assert.equal(o.material.roughness, m === 1 ? 0.32 : 0.64)
        tileMats++
      }
    })
  }
  assert.ok(batches >= 8, `Expected >= 8 InstancedMesh batches, got ${batches}`)
  assert.ok(lamps >= 1 && plaques >= 1 && tileMats >= 2)

  // 4. Raycast every hero/named building entrance stair tread against packed GLB meshes.
  const meshes = []
  scene.traverse((o) => {
    if (o.isMesh) {
      meshes.push([o, new Box3().setFromObject(o)])
    }
  })
  const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 1.2)
  let stairProbes = 0
  let maxStairErr = 0
  function probeStair(x, z, label) {
    const y = academicSurface(x, z)
    assert.ok(Number.isFinite(y), `No academicSurface at ${label} [${x}, ${z}]`)
    assert.equal(academicObstacle(x, z, 0.35), '', `Stair blocked at ${label} [${x}, ${z}]`)
    ray.ray.origin.set(x, y + 0.55, z)
    const nearby = meshes.filter(([, b]) => ray.ray.intersectsBox(b)).map(([o]) => o)
    const hit = ray.intersectObjects(nearby, false)[0]
    assert.ok(hit, `No packed tread mesh under ${label} [${x}, ${z}] y=${y}`)
    const err = Math.abs(hit.point.y - y)
    assert.ok(err < 0.004, `Stair error ${err.toFixed(4)}m at ${label} [${x}, ${z}] (hit=${hit.point.y}, expected=${y})`)
    stairProbes++
    maxStairErr = Math.max(maxStairErr, err)
  }

  for (const b of academicBuildings) {
    const ents = b.entrance ? [b.entrance, ...b.extraEntrances] : b.extraEntrances
    for (const ent of ents) {
      const c = Math.cos(ent.angle), s = Math.sin(ent.angle)
      const topLanding = ent.depth - (ent.steps - 1) * ent.tread
      for (const u of [-ent.width * 0.28, 0, ent.width * 0.28]) {
        // Test outermost bottom step, mid step, and top landing
        const ds = [
          ent.depth - ent.tread * 0.5,
          ent.depth - Math.floor(ent.steps / 2) * ent.tread - ent.tread * 0.5,
          Math.max(0.18, topLanding * 0.5),
        ]
        for (const dOut of ds) {
          const x = ent.x + u * c + dOut * s
          const z = ent.z - u * s + dOut * c
          probeStair(x, z, b.id)
        }
        // Verify first-tread transition from settled approach terrain AND zero floating stair underside.
        const ax = ent.x + u * c + (ent.depth + 0.15) * s
        const az = ent.z - u * s + (ent.depth + 0.15) * c
        const approachY = terrain.ground(ax, az)
        const ox = ent.x + u * c + (ent.depth - 0.05) * s
        const oz = ent.z - u * s + (ent.depth - 0.05) * c
        const firstTreadY = academicSurface(ox, oz)
        assert.ok(
          firstTreadY - approachY <= 0.28 && firstTreadY - approachY >= -0.05,
          `Bad first-tread rise ${(firstTreadY - approachY).toFixed(3)}m at ${b.id} [${ax.toFixed(2)}, ${az.toFixed(2)}] (approach=${approachY.toFixed(2)}, first=${firstTreadY.toFixed(2)})`,
        )
        const upRay = new Raycaster(new Vector3(ox, approachY - 10, oz), new Vector3(0, 1, 0), 0, 15)
        const nearby = meshes.filter(([, box]) => upRay.ray.intersectsBox(box)).map(([o]) => o)
        const underHit = upRay.intersectObjects(nearby, false)[0]
        assert.ok(
          underHit && underHit.point.y <= approachY - 0.5,
          `Floating stair underside at ${b.id} [${ox.toFixed(2)}, ${oz.toFixed(2)}] (approach=${approachY.toFixed(2)}, under=${underHit?.point.y.toFixed(2)})`,
        )
      }
    }
  }

  // 5. Grounding check: every building's actual GLB shell extends below natural terrain at perimeter.
  const shellBoxes = []
  for (const [o, box] of meshes) {
    const key = o.name.endsWith('_Shell') || o.name.endsWith('_Shells') || o.name.startsWith('NorthDorms_')
      ? o.name
      : (o.parent?.name || '')
    if (key.endsWith('_Shell') || key.endsWith('_Shells') || key.startsWith('NorthDorms_')) shellBoxes.push([o, box])
  }
  const groundRay = new Raycaster(new Vector3(), new Vector3(0, -1, 0), 0, 120)
  for (const b of academicBuildings) {
    // Check vertical bounding span of building mesh at its center
    const groundMin = Math.min(...b.poly.map(([x, z]) => terrain.ground(x, z)))
    const nearMeshes = shellBoxes.filter(([, box]) =>
      box.min.x <= b.cx && box.max.x >= b.cx && box.min.z <= b.cz && box.max.z >= b.cz,
    )
    assert.ok(nearMeshes.length > 0, `No shell mesh covering ${b.id}`)
    const lowest = Math.min(...nearMeshes.map(([, box]) => box.min.y))
    assert.ok(
      lowest <= groundMin - 0.15,
      `${b.id} plinth min.y=${lowest.toFixed(2)} not below terrain min=${groundMin.toFixed(2)}`,
    )
    // Verify real roof surface exists above a guaranteed interior point (not hollow top)
    const [rx, rz] = interiorPoint(b)
    groundRay.ray.origin.set(rx, b.h + b.floors * b.floorH + 25, rz)
    const roofHit = groundRay.intersectObjects(nearMeshes.map(([o]) => o), false)[0]
    assert.ok(roofHit && roofHit.point.y >= b.h + b.floors * b.floorH - 0.2, `Missing roof at ${b.id} [${rx}, ${rz}]`)
  }

  // 6. Decoded-triangle XZ footprint coverage on all major hero landmarks (>= 95% exact grid coverage).
  // Use the whole building's shell + facade group bounding meshes (Blender exports one mesh per material group).
  const HERO_IDS = [
    'Library', 'Economics', 'Chemistry', 'Nanqiang2', 'Keli',
    'VisitorCenter', 'ZhongMingxuan', 'Guoguang1', 'Guoguang2', 'Guoguang3',
  ]
  const v0 = new Vector3(), v1 = new Vector3(), v2 = new Vector3()
  function triHitsXZ(px, pz, ax, az, bx, bz, cx, cz) {
    const d1 = (px - bx) * (az - bz) - (ax - bx) * (pz - bz)
    const d2 = (px - cx) * (bz - cz) - (bx - cx) * (pz - cz)
    const d3 = (px - ax) * (cz - az) - (cx - ax) * (pz - az)
    return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0))
  }
  const coverage = {}
  for (const id of HERO_IDS) {
    const b = academicBuildings.find((item) => item.id === id)
    // Blender glTF exporter splits multi-material objects into sibling primitives under a parent node named `${id}_Shell`.
    const shellNode = scene.getObjectByName(id + '_Shell')
    assert.ok(shellNode, `Missing shell node for ${id}`)
    const tris = []
    shellNode.traverse((m) => {
      if (!m.isMesh) return
      const pos = m.geometry.attributes.position
      const index = m.geometry.index
      const count = index ? index.count : pos.count
      for (let k = 0; k < count; k += 3) {
        const a = index ? index.getX(k) : k
        const bIdx = index ? index.getX(k + 1) : k + 1
        const c = index ? index.getX(k + 2) : k + 2
        v0.fromBufferAttribute(pos, a).applyMatrix4(m.matrixWorld)
        v1.fromBufferAttribute(pos, bIdx).applyMatrix4(m.matrixWorld)
        v2.fromBufferAttribute(pos, c).applyMatrix4(m.matrixWorld)
        tris.push([v0.x, v0.z, v1.x, v1.z, v2.x, v2.z])
      }
    })
    let inside = 0, covered = 0
    for (let x = b.minX + 0.5; x < b.maxX; x += 2.0) {
      for (let z = b.minZ + 0.5; z < b.maxZ; z += 2.0) {
        if (polySignedDistance(x, z, b.poly) > -0.25) continue
        inside++
        if (tris.some(([ax, az, bx, bz, cx, cz]) => triHitsXZ(x, z, ax, az, bx, bz, cx, cz))) covered++
      }
    }
    const pct = inside ? (100 * covered) / inside : 0
    coverage[id] = Number(pct.toFixed(2))
    assert.ok(pct >= 95, `${id} footprint coverage too low: ${pct.toFixed(2)}%`)
  }

  console.log({
    buildings: academicBuildings.length,
    roadPoints: roadPoints.length,
    batches,
    stairProbes,
    maxStairErr: Number(maxStairErr.toFixed(5)),
    coverage,
  })
} finally {
  await server.close()
}
