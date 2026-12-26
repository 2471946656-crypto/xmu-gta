import test from 'node:test'
import assert from 'node:assert/strict'
import {
  loadTerrain,
  origin,
  sea,
  roads,
  lakes,
  field,
  xs,
  zs,
  contains,
  clearsRoads,
  viaduct,
  walkLine,
} from '../src/scene/simingTerrain.ts'
const terrain = await loadTerrain()
const { ground, heights } = terrain

test('local gate origin, 4 m campus mesh, mountain and Haiyun extent', () => {
  assert.deepEqual(origin, [24.43978285, 118.0885496])
  assert.equal(ground(0, 0), 0)
  assert.ok(sea < 0)
  for (const axis of [xs, zs]) assert.ok(axis.every((v, i) => !i || [4, 16].includes(v - axis[i - 1])))
  assert.ok(heights.every(Number.isFinite))
  assert.ok(heights.reduce((a, b) => Math.max(a, b)) > 200)
  assert.ok(ground(758, 497) > 100)
  assert.ok(ground(-726, 1970) > sea)
  assert.ok(ground(-650, 880) < sea)
  assert.ok(ground(-545, 808) > sea)
  for (let j = 0; j < zs.length - 1; j += 17)
    for (let i = 0; i < xs.length - 1; i += 13) {
      const x = (xs[i] + xs[i + 1]) / 2,
        z = (zs[j] + zs[j + 1]) / 2
      assert.equal(ground(x, z), (heights[j * xs.length + i + 1] + heights[(j + 1) * xs.length + i]) / 2)
    }
})
test('Shangxian level pitch, curved north rim and seaward opening', () => {
  const [x, z] = field.center,
    [u, v] = field.axis
  const sample = (a, b) => ground(x + a * u + b * v, z + a * v - b * u)
  assert.ok(Math.abs(sample(0, 0) - sea - 7) < 0.01)
  for (let a = -45; a <= 45; a += 5)
    for (let b = -30; b <= 30; b += 5) assert.ok(Math.abs(sample(a, b) - sample(0, 0)) < 0.01)
  assert.ok(sample(0, 65) > sample(0, 0) + 7)
  assert.ok(sample(0, 65) > sample(0, -65) + 6)
})
test('Furong and Siyuan have distinct banks, lowered beds and a dry island', () => {
  assert.equal(lakes.length, 2)
  for (const [i, [x, z]] of [
    [-80, 515],
    [57, 1100],
  ].entries()) {
    const { level, points } = lakes[i]
    assert.ok(contains(points, x, z))
    assert.ok(ground(x, z) < level + sea - 1)
    for (const [a, b] of points) assert.ok(Math.abs(ground(a, b) - sea - level) < 1.1)
  }
  assert.ok(ground(-76, 505) > lakes[0].level + sea)
})
test('road footprint is above the sea and both basins with continuous grades', () => {
  for (const name of ['群贤路', '嘉庚路', '芙蓉路', '博学路', '凌云路', '思明南路', '大学路', '环岛南路'])
    assert.ok(
      roads.some((r) => r.name === name),
      name,
    )
  let probes = 0,
    steepest = 0
  for (const r of roads) {
    assert.ok(r.points.length >= 2)
    let last
    for (const { x, z, nx, nz } of walkLine(r.points, 1)) {
      for (const offset of [-r.width / 2, 0, r.width / 2]) {
        const u = x + nx * offset,
          v = z + nz * offset
        assert.ok(ground(u, v) > sea, r.name + ' shoreline')
        for (const l of lakes) {
          if (contains(l.points, u, v)) assert.ok(ground(u, v) > sea + l.level, r.name + ' ' + l.name)
        }
        probes++
      }
      const y = ground(x, z)
      if (last !== undefined) steepest = Math.max(steepest, Math.abs(y - last))
      last = y
    }
  }
  console.log({ probes, steepest })
  assert.ok(steepest < 0.14)
})
test('on/off ramps match the deck and Daxue Road at the exact joints', () => {
  const decks = viaduct(terrain)
  for (const { road, width } of decks)
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1],
        b = road[i]
      for (let j = 0; j <= 5; j++) {
        const t = j / 5
        const y = a.y + t * (b.y - a.y),
          x = a.x + t * (b.x - a.x),
          z = a.z + t * (b.z - a.z)
        const k = width / 2 / Math.hypot(b.x - a.x, b.z - a.z)
        for (const side of [-1, 0, 1]) {
          const X = x + side * k * (b.z - a.z),
            Z = z - side * k * (b.x - a.x)
          assert.ok(y > ground(X, Z) - 0.05, `Deck below ground at ${X}, ${Z}`)
        }
      }
    }
  for (const [i, j] of [
    [2, 0],
    [3, 1],
  ]) {
    const ramp = decks[i].road
    const joint = ramp.at(i === 2 ? 0 : -1),
      end = ramp.at(i === 2 ? -1 : 0)
    assert.deepEqual(
      decks[j].road.find((p) => p.x === joint.x && p.z === joint.z),
      joint,
    )
    assert.equal(end.y, ground(end.x, end.z))
  }
})

test('exclude junction lights and piers over live lanes', () => {
  assert.equal(clearsRoads(-139.648, 274.416, 0.35), false)
  assert.equal(clearsRoads(-473.441, 752.995, 1.4), false)
  let lights = 0,
    piers = 0
  // Check accepted placements independently, using tangent and normal distances.
  function verify(x, z, radius) {
    if (!clearsRoads(x, z, radius)) return false
    for (const { width, points } of roads)
      for (let i = 1; i < points.length; i++) {
        const [a, b] = points[i - 1],
          u = points[i][0] - a,
          v = points[i][1] - b
        const length = Math.hypot(u, v)
        const along = ((x - a) * u + (z - b) * v) / length
        const across = ((x - a) * v - (z - b) * u) / length
        const distance = Math.hypot(across, Math.max(-along, along - length, 0))
        assert.ok(distance >= width / 2 + radius)
      }
    return true
  }
  for (const { points, width } of roads)
    for (const { x, z, nx, nz } of walkLine(points, 38)) {
      if (verify(x + nx * (width / 2 + 0.65), z + nz * (width / 2 + 0.65), 0.35)) lights++
    }
  for (const { road } of viaduct(terrain)) {
    let next = 16
    for (let i = 1; i < road.length; i++) {
      const a = road[i - 1],
        b = road[i]
      const length = Math.hypot(b.x - a.x, b.z - a.z)
      if (next < length) {
        const t = next / length,
          x = a.x + t * (b.x - a.x),
          z = a.z + t * (b.z - a.z),
          y = a.y + t * (b.y - a.y)
        if (y > ground(x, z) + 1 && verify(x, z, 1.4)) piers++
        next += 32
      }
      next -= length
    }
  }
  console.log({ lights, piers })
  assert.ok(lights > 300 && piers > 100)
})
