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
  }
})
