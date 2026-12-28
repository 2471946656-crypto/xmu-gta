import assert from 'node:assert/strict'
import test from 'node:test'
import { ViewBudget, initialViewProfile } from '../src/scene/viewBudget.ts'
import { streamDistricts } from '../src/scene/stream.ts'

test('initialViewProfile scales conservatively for weak/software/mobile devices', () => {
  assert.deepEqual(initialViewProfile({ renderer: 'ANGLE (Google, SwiftShader)' }), { start: 1.0, max: 2.5 })
  assert.deepEqual(initialViewProfile({ mobile: true, hardwareConcurrency: 8 }), { start: 1.0, max: 2.5 })
  assert.deepEqual(initialViewProfile({ deviceMemory: 4, hardwareConcurrency: 8 }), { start: 1.0, max: 2.5 })
  assert.deepEqual(initialViewProfile({ deviceMemory: 8, hardwareConcurrency: 6 }), { start: 2.2, max: 6.5 })
  // Chromium caps deviceMemory at 8 even on 16+ GiB desktops.
  assert.deepEqual(initialViewProfile({ deviceMemory: 8, hardwareConcurrency: 10 }), { start: 3.2, max: 12.0 })
})

test('ViewBudget expands smoothly on steady 60 FPS and waits while assets load', () => {
  const b = new ViewBudget({ deviceMemory: 8, hardwareConcurrency: 10 })
  assert.equal(b.scale, 3.2)
  // Warmup ignores initial 2 s.
  for (let i = 0; i < 120; i++) b.sample(16.6, 0)
  assert.equal(b.scale, 3.2)
  // Still waiting when inFlight > 0.
  for (let i = 0; i < 120; i++) b.sample(16.6, 1)
  assert.equal(b.scale, 3.2)
  // Expands cleanly once inFlight === 0.
  for (let i = 0; i < 120; i++) b.sample(16.6, 0)
  assert.ok(b.scale > 3.2)
  // Ignores tab-switch outliers and invalid dt.
  const before = b.scale
  b.sample(5000, 0)
  b.sample(Number.NaN, 0)
  assert.equal(b.scale, before)
})

test('ViewBudget backs off on sustained lag and caps thrashing during cooldown', () => {
  const b = new ViewBudget({ deviceMemory: 8, hardwareConcurrency: 10 })
  for (let i = 0; i < 130; i++) b.sample(16.6, 0) // clear warmup
  const peak = b.scale
  for (let i = 0; i < 55; i++) b.sample(26, 0) // ~1.43 s at ~38 FPS sustained -> 1 drop step
  assert.ok(b.scale < peak)
  const lowered = b.scale
  // Even with smooth frames immediately after, cooldown holds ceiling.
  for (let i = 0; i < 200; i++) b.sample(16.6, 0)
  assert.equal(b.scale, lowered)
  // Severe stutter drops faster toward 1.0 floor.
  for (let i = 0; i < 40; i++) b.sample(45, 0)
  assert.ok(b.scale < lowered && b.scale >= 1)
})

test('streamDistricts throttles extra scaled loads without blocking base-radius loads', async () => {
  const resolvers = new Map()
  const started = []
  const make = (id, minZ, maxZ) => ({
    id, url: `/${id}.glb`, bounds: [[-10, 10, minZ, maxZ]], loadRadius: 100, unloadRadius: 150,
  })
  const update = streamDistricts(
    [make('far1', -300, -280), make('far2', -320, -300), make('far3', -340, -320), make('near', -50, 50)],
    (d) => new Promise((resolve) => { started.push(d.id); resolvers.set(d.id, () => resolve(d.id)) }),
    () => {},
    () => {},
  )
  // With scale = 4 and maxExtraInFlight = 2, only far1 & far2 start, while near ALWAYS starts.
  update(0, 0, 4, 2)
  assert.deepEqual(started, ['far1', 'far2', 'near'])
  assert.equal(update.pending, 3)
  resolvers.get('far1')()
  resolvers.get('near')()
  await new Promise((r) => setTimeout(r, 0))
  assert.equal(update.pending, 1)
  update(0, 0, 4, 2)
  assert.deepEqual(started, ['far1', 'far2', 'near', 'far3'])
  resolvers.get('far2')()
  resolvers.get('far3')()
  await new Promise((r) => setTimeout(r, 0))
  // Shrinking scale below far distance cleanly releases them.
  update(0, 0, 1, 2)
  assert.equal(update.pending, 0)
})
