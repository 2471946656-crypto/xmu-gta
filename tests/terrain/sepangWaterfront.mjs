import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'

export async function checkFurong(gltf, floor, obstruction, land) {
  const buffer = await readFile('public/my/Furong.glb')
  const { scene } = await gltf.parseAsync(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength), '')
  scene.updateMatrixWorld(true)
  const deck = []
  scene.traverse((o) => {
    if (o.isMesh && ['FurongBoards', 'FurongSteps'].includes(o.material.name)) deck.push(o)
  })
  assert(deck.length >= 2)
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, .62)
  let count = 0, worst = 0
  function contact(x, z) {
    const y = floor(x, z)
    assert(!obstruction(x, z), 'blocked deck ' + [x, z, obstruction(x, z)])
    ray.ray.origin.set(x, y + .31, z)
    const mesh = ray.intersectObjects(deck, false)[0]?.point.y
    assert(Math.abs(mesh - y) < .002, 'deck height ' + [x, z, y, mesh])
    worst = Math.max(worst, Math.abs(mesh - y))
    count++
  }
  for (const dz of [-1.4, 0, 1.4]) {
    const z = 28 + dz
    // Include ten metres of approach on both shores. The original
    // tree line left a trunk in the centre of the far run-out.
    let last = floor(382, z)
    for (let i = 0; i <= 328; i++) {
      const x = 382 + i / 4
      assert(!obstruction(x, z) && Math.abs(floor(x, z) - last) < .16, 'bridge approach ' + [x, z])
      if (392 < x && x < 454) contact(x, z)
      last = floor(x, z)
    }
  }
  for (const sign of [-1, 1]) {
    for (let x = 392; x <= 454; x += .5) assert(obstruction(x, 28 + sign * 2.12))
    assert(obstruction(424, 28 + sign * 3))
    assert(land.waters[0].distance(424, 28) < 0)
    for (let z = -81.8; z < -74; z += .17) contact(417 + sign * 13.18, z)
    assert(obstruction(417 + sign * 11, -78))
    assert(obstruction(417 + sign * 13.87, -78))
  }
  for (let x = 404; x <= 430; x += .25) contact(x, -74.8)
  for (const x of [415.6, 417, 418.4]) {
    let last = floor(x, -99)
    for (let i = 1; i <= 210; i++) {
      const z = -99 + i / 10
      assert(!obstruction(x, z) && Math.abs(floor(x, z) - last) < .13, 'stage approach ' + [x, z])
      if (z > -89.82) contact(x, z)
      last = floor(x, z)
    }
  }
  assert(obstruction(417, -76.52) && obstruction(417, -73.6))
  assert(obstruction(417, -70) && obstruction(409, -40))
  assert(obstruction(390, -82) && obstruction(435, -71))
  // Exercise both stair flights and the level landing. Sample away
  // from the edges to avoid a neighbouring tread's vertical face.
  for (const x of [415.85, 417, 418.15]) {
    for (let i = 0; i < 10; i++) {
      contact(x, -99 - (8.86 + .365 * i + .18))
      contact(x, -99 - (14.2 + .37 * i + .18))
    }
    contact(x, -112.25)
    for (const step of [.5, .235]) {
      let last = floor(x, -119)
      for (let z = -119; z <= -77.4; z += step) {
        assert(!obstruction(x, z) && Math.abs(floor(x, z) - last) < .35, 'aisle ' + [x, z])
        last = floor(x, z)
      }
    }
  }
  for (const side of [-1, 1]) for (let i = 0; i <= 80; i++) {
    assert.equal(obstruction(417 + side * 1.69, -108 - i * .11), '阶梯扶手')
    const a = Math.PI / 2 * i / 80
    const x = 417 + side * 14 * Math.sin(a), z = -99 - 19.5 * Math.cos(a)
    assert(!obstruction(x, z), 'hill approach ' + [x, z])
  }
  console.log('Furong stage and bridge contacts', count, 'max error (m)', worst)
  return scene
}

export function checkShore(shoreGarden, batch, kit, floor, land, obstruction, lowBeds, shoreObstacle) {
  const footprints = [...shoreGarden, ...lowBeds].map(({name, x, z, scale}) => ({
    x, z, radius: name === 'Lamp_Lawn' ? .134 : scale * (name ? .3 : .38),
  }))
  let samples = 0
  for (const { x, z, radius } of footprints) {
    for (const r of [.16, .36, 3.2]) for (const side of [-1, 1]) {
      for (const offset of [-.005, .005]) {
        const d = (radius + r + offset) * side
        for (const [u, v] of [[x+d, z], [x, z+d]]) {
          const expected = footprints.some((p) => Math.hypot(u-p.x, v-p.z) < r+p.radius)
          assert.equal(shoreObstacle(u, v, r), expected)
          samples++
        }
      }
    }
  }
  console.log('Shore obstacle samples', samples)
  const matrix = new T.Matrix4()
  const pos = new T.Vector3()
  const totals = {}
  for (const [name, mesh] of [['Lamp_Lawn', 'Kit_Lamp_Lawn_Lantern'], ['Tree_Camphor', 'Kit_Tree_Camphor_Crown']]) {
    const group = kit.getObjectByName(mesh)
    const instance = group.isMesh ? group : group.children.find((o) => o.isMesh)
    const inverse = instance.matrixWorld.clone().invert()
    const items = shoreGarden.filter((p) => p.name === name)
    assert(items.length > 5)
    let found = 0
    for (const o of batch.root.children) {
      if (o.geometry !== instance.geometry) continue
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, matrix)
        pos.setFromMatrixPosition(matrix.multiply(inverse))
        const item = items.find(({ x, z }) => Math.hypot(x-pos.x, z-pos.z) < .002)
        if (!item) continue
        const { x, z } = item
        assert(obstruction(x, z) === '湖岸设施')
        assert(land.waters[0].distance(x, z) > 4)
        assert(Math.abs(floor(x,z) - pos.y - (name === 'Lamp_Lawn' ? 0 : .045)) < .002)
        found++
      }
    }
    assert.equal(found, items.length, name)
    totals[name] = found
  }
  const groups = batch.root.children.filter((o) => o.name === 'Furong beds')
  const local = kit.getObjectByName('Kit_Shrub_Crown').matrixWorld.clone().invert()
  const matched = new Set()
  for (const group of groups) {
    const { color, position } = group.geometry.attributes
    assert(color && color.count === position.count, 'missing shrub vertex tint')
    if (!group.visible) {
      assert.equal(group.geometry.index.count, 36)
      assert(color.getX(0) > .15 && color.getX(2) > color.getX(0))
      continue
    }
    assert.equal(group.geometry.index.count, 192 * 3)
    for (let i = 0; i < group.count; i++) {
      group.getMatrixAt(i, matrix)
      pos.setFromMatrixPosition(matrix.multiply(local))
      const plant = lowBeds.find(({ x, z }) => Math.hypot(pos.x - x, pos.z - z) < .002)
      assert(plant && !matched.has(plant))
      matched.add(plant)
      const { x, z, scale } = plant
      assert(Math.abs(pos.y - floor(x, z) + .29 * scale) < .002)
      assert.equal(obstruction(x, z), '湖岸设施')
      assert(land.waters[0].distance(x, z) > 5)
    }
  }
  assert(matched.size >= 20 && matched.size === lowBeds.length)
  console.log('Checked shore kit placements', totals, 'low shrubs', matched.size)
  // One visible bronze body per original diffuser, including any lawn
  // lamps placed by the forecourt and the other garden groups.
  const diffuser = kit.getObjectByName('Kit_Lamp_Lawn_Lantern').children
    .find((o) => o.material.name === 'SpotGlass').geometry
  const lampCount = batch.root.children.filter((o) => o.geometry === diffuser)
    .reduce((sum, o) => sum + o.count, 0)
  assert(lampCount >= totals.Lamp_Lawn)
  return lampCount
}

// Exercise the reflection cache and the renderer state it borrows.
// Use the real packed geometry and camera, with a stand-in for GPU output.
export async function checkReflection(server, models, level) {
  const { lakeReflection } = await server.ssrLoadModule('/src/scene/sepangReflection.ts')
  const night = { value: 0 }, rain = { value: 0 }
  const mirror = lakeReflection(level, night, rain)
  mirror.prepare(models)
  const camera = new T.PerspectiveCamera(55, 16 / 9, .1, 500)
  const previous = new T.WebGLRenderTarget(10, 10)
  const colour = new T.Color(0x783025)
  let target = previous, alpha = .6, calls = 0, triangles = 0, fail = false
  const renderer = {
    getRenderTarget: () => target,
    setRenderTarget(t) { target = t },
    getClearColor(c) { return c.copy(colour) },
    getClearAlpha: () => alpha,
    setClearColor(c, a) { colour.set(c); alpha = a },
    render(scene, view) {
      calls++
      assert.equal(view, camera)
      assert.equal(target.texture, mirror.texture)
      assert.equal(alpha, 0)
      assert.equal(scene.children.length, 1)
      const mesh = scene.children[0]
      const { position, shade } = mesh.geometry.attributes
      assert.equal(position.count, shade.count)
      assert.equal(mesh.material.uniforms.night, night)
      assert.equal(mesh.material.uniforms.rain, rain)
      if (!triangles) {
        triangles = position.count / 3
        assert(position.array.every(Number.isFinite))
        assert(triangles > 1000 && triangles < 50000)
      }
      if (fail) throw Error('test interruption')
    },
  }
  function update(expected) {
    mirror.update(camera, renderer)
    assert.equal(target, previous)
    assert.equal(colour.getHex(), 0x783025)
    assert.equal(alpha, .6)
    assert.equal(calls, expected)
  }
  camera.position.set(-10, 3, 0)
  camera.lookAt(350, level, 80)
  update(0)
  assert.equal(mirror.strength.value, 0)
  camera.position.set(251, 3, 80)
  camera.lookAt(180, level, 80)
  update(0)
  camera.lookAt(350, level, 80)
  update(1)
  assert.equal(mirror.strength.value, 1)
  update(1)
  night.value = 1
  update(2)
  night.value = 0
  rain.value = 1
  fail = true
  assert.throws(() => mirror.update(camera, renderer), /test interruption/)
  assert.equal(target, previous)
  assert.equal(colour.getHex(), 0x783025)
  assert.equal(alpha, .6)
  fail = false
  update(4)
  camera.position.x += .2
  update(5)
  previous.dispose()
  console.log('Reflection cache, clipping and target restore', triangles, 'triangles')
}
