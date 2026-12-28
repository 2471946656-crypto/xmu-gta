import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import { buildJingxianFoliage } from '../src/scene/jingxianFoliage.ts'

const junctions = [-12, -81, -152, -235, -332]
const sports = JSON.parse(fs.readFileSync('src/scene/sports.json', 'utf8'))

test('jingxianFoliage keeps sidewalks, junctions, steps, and sports fences clear', () => {
  const items = buildJingxianFoliage()
  const trees = items.filter((i) => i.name.startsWith('Kit_Tree_'))
  const shrubs = items.filter((i) => i.name === 'Kit_Shrub')
  assert.ok(trees.length >= 40, `expected >= 40 trees, got ${trees.length}`)
  assert.ok(shrubs.length >= 30, `expected >= 30 shrubs, got ${shrubs.length}`)

  for (const item of items) {
    assert.ok([item.x, item.z, item.heading, item.scale].every(Number.isFinite))
    assert.ok(item.scale > 0.7 && item.scale < 1.4, `unexpected scale ${item.scale}`)
    // Strictly outside 13.8 m sidewalk (students/bikes/tactile strips/lamps).
    assert.ok(Math.abs(item.x) >= 15.0, `too close to sidewalk: ${item.name} at (${item.x},${item.z})`)
    // Clear of East Gate guardhouses (|x| <= 30, z in [-10, 10]).
    assert.ok(!(Math.abs(item.x) < 32 && item.z > -12 && item.z < 12), `hits gate guardhouse: (${item.x},${item.z})`)
    // Clear of road junctions within the avenue corridor.
    if (Math.abs(item.x) < 32) {
      for (const j of junctions) {
        assert.ok(Math.abs(item.z - j) >= 10.0, `blocks junction ${j}: ${item.name} at (${item.x},${item.z})`)
      }
    }
    // Clear of basketball court entrance (z in [-266, -254], x > 18).
    assert.ok(!(item.x > 18 && item.z > -266 && item.z < -254), `blocks court gate: (${item.x},${item.z})`)
    // Clear of Lab 5# east steps (x <= -30.5) & building bodies.
    assert.ok(item.x > -30.5 || item.z > -15, `hits Lab 5/He Mu frontage: (${item.x},${item.z})`)
    // Clear of sports walls.
    const r = item.name === 'Kit_Shrub' ? 0.55 : 0.45
    for (const [l, h, a, b] of sports.walls) {
      assert.ok(
        !(item.x + r > l && item.x - r < h && item.z + r > a && item.z - r < b),
        `hits sports wall [${l},${h},${a},${b}]: ${item.name} at (${item.x},${item.z})`,
      )
    }
    // Clear of P1-P4 underground garage ramps and approach mouths.
    for (const [label, mx, my, dx] of sports.portals) {
      const lo = Math.min(mx, mx + dx * 15) - (dx > 0 ? 1.8 : 0.5)
      const hi = Math.max(mx, mx + dx * 15) + (dx < 0 ? 1.8 : 0.5)
      assert.ok(
        !(item.x + r > lo && item.x - r < hi && Math.abs(item.z + my) < 2.1 + r),
        `blocks garage portal ${label}: ${item.name} at (${item.x},${item.z})`,
      )
    }
    // Clear of exterior east stairs and North Entrance Portal apron.
    for (const cx of sports.eastStairs) {
      assert.ok(
        !(Math.abs(item.x - cx) < 3.0 + r && item.z > -42.5 && item.z < -33.0),
        `blocks east stair ${cx}: ${item.name} at (${item.x},${item.z})`,
      )
    }
    assert.ok(
      !(item.x > 229.5 && item.x < 248.5 && Math.abs(item.z + 112) < 6.4 + r),
      `blocks North Entrance Portal: ${item.name} at (${item.x},${item.z})`,
    )
  }
})
