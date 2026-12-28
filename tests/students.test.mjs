import assert from 'node:assert/strict'
import test from 'node:test'
import { Group } from 'three'
import {
  advanceRiders,
  commuter,
  footprint,
  road,
  gapAhead,
  lanes,
  track,
} from '../src/scene/studentRoutes.ts'
import { createCrossing, stepTraffic, crossingZ } from '../src/scene/npcCrossing.ts'

test('walking, jogging and riding paths stay tangent across both turns and the lap seam', () => {
  for (const path of [road, ...lanes, ...[0, 2, 4, 6].map(track)]) {
    for (let d = 0; d < path.length; d += 0.1) {
      const p = path.at(d),
        q = path.at(d + 0.001)
      assert.ok(Math.abs((q.x - p.x) * 1000 - Math.sin(p.yaw)) < 0.001)
      assert.ok(Math.abs((q.z - p.z) * 1000 - Math.cos(p.yaw)) < 0.001)
    }
    assert.deepEqual(path.at(0), path.at(path.length))
  }
})

test('braking, stopped queue and recovery across the lap seam', () => {
  const riders = Array.from({ length: 12 }, (_, i) => commuter(i, 12))
  const player = road.at(2)
  for (let i = 0; i < 1400; i++) {
    advanceRiders(riders, 0.05, [{ position: player }], [], false)
    for (const r of riders) assert.ok(footprint(player, r) > 0.79)
  }
  const last = riders.at(-1)
  assert.equal(last.speed, 0)
  assert.ok(last.braking)
  for (let i = 0; i < 120; i++) advanceRiders(riders, 0.05, [], [], false)
  assert.ok(last.speed > 2)
  assert.ok(last.distance < 40)
})

// The walker used to step inside a stationary rider at 203.15 s / 20 Hz
// and 310.05 s / 60 Hz. Cover both traffic directions for multiple laps.
for (const fps of [20, 60])
  test('crossing and two car lanes at ' + fps + ' Hz', () => {
    const riders = Array.from({ length: 12 }, (_, i) => commuter(i, 12))
    const cars = [new Group(), new Group()],
      walker = createCrossing()
    let crossings = 0
    for (let i = 0; i < 345 * fps; i++) {
      const old = walker.direction
      stepTraffic(walker, cars, riders, 1 / fps, undefined, riders)
      if (old !== walker.direction) crossings++
      const point = { x: walker.x, z: crossingZ }
      advanceRiders(riders, 1 / fps, [{ position: point }], cars, false)
      riders.forEach((r, j) => {
        assert.ok(footprint(point, r) > 0.79)
        assert.ok(gapAhead(road, r.distance, riders[(j + 1) % 12].distance) > 2.61)
        for (const car of cars)
          assert.ok(
            Math.abs(r.position.x - car.position.x) > 1.36 ||
              Math.abs(r.position.z - car.position.z) > 2.6,
          )
      })
    }
    assert.ok(crossings >= 25)
    assert.ok(riders.every((v) => v.rolled > road.length * 2))
  })

test('wet roads reduce cruising speed without changing the route', () => {
  const dry = [commuter(0, 2), commuter(1, 2)],
    wet = structuredClone(dry)
  for (let i = 0; i < 100; i++) {
    advanceRiders(dry, 0.05, [], [], false)
    advanceRiders(wet, 0.05, [], [], true)
  }
  assert.ok(wet[0].speed < dry[0].speed)
  assert.ok(wet[0].rolled < dry[0].rolled)
  assert.equal(wet[0].position.x, dry[0].position.x)
})

test('cyclists brake cleanly behind a stopped campus bus without clipping inside', () => {
  const rider = commuter(0, 1)
  // Place rider ~8 m behind a stopped northbound bus at East Gate (x=5.05, z=-28).
  const startDist = 14
  rider.distance = startDist
  rider.position = road.at(startDist)
  const busPos = road.at(startDist + 12)
  const bus = { x: busPos.x, z: busPos.z, fx: Math.sin(busPos.yaw), fz: Math.cos(busPos.yaw), halfLen: 4.35, halfWid: 1.28 }
  for (let i = 0; i < 160; i++) {
    advanceRiders([rider], 0.05, [], [], false, [bus])
    const dx = rider.position.x - bus.x
    const dz = rider.position.z - bus.z
    const localX = dx * bus.fx + dz * bus.fz
    const localZ = -dx * bus.fz + dz * bus.fx
    const inside = Math.abs(localX) < 4.25 && Math.abs(localZ) < 1.21
    assert.equal(inside, false, `cyclist clipped into bus at step ${i}: local=(${localX.toFixed(2)}, ${localZ.toFixed(2)})`)
  }
  assert.equal(rider.speed, 0)
  assert.ok(rider.braking)
})
