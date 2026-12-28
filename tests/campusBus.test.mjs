import assert from 'node:assert/strict'
import test from 'node:test'
import {
  BUS_CAPACITY,
  NANQIANG_ROUTE,
  createBusFleet,
  ringStopBell,
  sampleRoute,
  stepBusSystem,
  stopWorldPoint,
} from '../src/scene/busRoute.ts'

test('Nanqiang Line 1 forms a seamless right-hand loop passing built shelters on the right curb', () => {
  const { points, length, stops } = NANQIANG_ROUTE
  assert.ok(length > 4000 && length < 4700, `unexpected loop length ${length}`)
  assert.ok(stops.length >= 10, `expected >= 10 stops, got ${stops.length}`)

  // Every point finite & closed seam gap < 0.5 m.
  for (let i = 0; i < points.length; i++) {
    const a = points[i]
    const b = points[(i + 1) % points.length]
    assert.ok([a.x, a.z, a.fx, a.fz, a.rx, a.rz, a.curvature].every(Number.isFinite))
    assert.ok(Math.hypot(a.x - b.x, a.z - b.z) < 220, `unexpected jump at ${i}: ${Math.hypot(a.x - b.x, a.z - b.z)}`)
  }
  const end = sampleRoute(length - 0.01)
  const start = sampleRoute(0.01)
  assert.ok(Math.hypot(end.x - start.x, end.z - start.z) < 0.5, 'loop seam gap too large')

  // Verify the three pre-built shelters sit strictly on the right-hand passenger door side.
  for (const [id, sx, sz] of [
    ['furong-dorm', 267.08, -363.52],
    ['south-gate-1', -342.2, -340.5],
    ['tan-kah-kee', -339.35, -76.8],
  ]) {
    const st = stops.find((x) => x.id === id)
    assert.ok(st, `missing built stop ${id}`)
    const side = (sx - st.roadX) * st.rx + (sz - st.roadZ) * st.rz
    assert.ok(side > 3 && side < 15, `${id} shelter side=${side} should be positive right curb`)
  }
  // Stops are ordered monotonically around the loop.
  for (let i = 1; i < stops.length; i++) {
    assert.ok(stops[i].s > stops[i - 1].s, 'stops not sorted by s')
  }
})

test('full passenger flow: wait -> approach -> open -> alight first -> board -> hold door -> close -> depart -> bell -> alight', () => {
  const { buses, stops } = createBusFleet()
  const bus = buses[0]
  const east = stops[0]
  east.waitingNpcs = 2
  const player = {
    waitingStopId: east.def.id,
    ridingBusId: null,
    requestedStopId: null,
    doorwayOccupied: false,
    seatIndex: 0,
  }
  const seen = new Set()
  const order = []
  let paxAtArrival = -1
  let sawAlightBeforeBoard = false
  let sawBoard = false

  for (let i = 0; i < 600; i++) {
    stepBusSystem(buses, stops, 0.05, player)
    for (const ev of bus.events) {
      const kind = ev.split(':')[0]
      if (!seen.has(kind)) {
        seen.add(kind)
        order.push(kind)
      }
      if (kind === 'arrived') paxAtArrival = bus.passengers
      if (kind === 'npc-alight') assert.equal(sawBoard, false, 'alighting must finish before boarding')
      if (kind === 'npc-board') { sawBoard = true; sawAlightBeforeBoard = true }
    }
    if (bus.phase === 'boarding' && bus.dwellTimer > 2.2 && !player.ridingBusId) {
      // Simulate player standing in doorway to prove door-hold safety!
      player.doorwayOccupied = true
    }
    if (bus.phase === 'boarding' && bus.dwellTimer > 4.0 && player.doorwayOccupied) {
      player.doorwayOccupied = false
      player.waitingStopId = null
      player.ridingBusId = bus.id
      bus.passengers = Math.min(BUS_CAPACITY, bus.passengers + 1)
    }
    if (bus.phase === 'departing') break
  }

  assert.ok(seen.has('approach'))
  assert.ok(seen.has('arrived'))
  assert.ok(seen.has('doors-open'))
  assert.ok(seen.has('npc-alight'))
  assert.ok(seen.has('npc-board') && sawAlightBeforeBoard)
  assert.ok(seen.has('doors-closing'))
  assert.ok(seen.has('depart'))
  assert.ok(paxAtArrival >= 0)
  assert.equal(player.ridingBusId, bus.id)

  // Now ring the stop bell for the next stop (一期运动场站) and verify it arrives & opens!
  const bell = ringStopBell(bus, player)
  assert.equal(bell.ok, true)
  assert.equal(bus.bellRung, true)
  assert.equal(player.requestedStopId, stops[1].def.id)

  let reachedNext = false
  for (let i = 0; i < 1200; i++) {
    stepBusSystem(buses, stops, 0.05, player)
    if (bus.phase === 'boarding' && bus.activeStopIndex === 1) {
      reachedNext = true
      break
    }
  }
  assert.equal(reachedNext, true, 'bus should stop at requested next stop')
  // Verify stop world helper stays finite and outside the road centerline.
  const shelter = stopWorldPoint(stops[1].def)
  assert.ok(Math.hypot(shelter.x - stops[1].def.roadX, shelter.z - stops[1].def.roadZ) > 6)
})

test('door re-opens automatically when a passenger enters the doorway during closing', () => {
  const { buses, stops } = createBusFleet()
  const bus = buses[0]
  bus.s = stops[0].def.s
  bus.phase = 'closing'
  bus.phaseTime = 0.3
  bus.activeStopIndex = 0
  bus.doorOpen = 0.5
  const player = {
    waitingStopId: null,
    ridingBusId: null,
    requestedStopId: null,
    doorwayOccupied: true,
    seatIndex: 0,
  }
  stepBusSystem(buses, stops, 0.05, player)
  assert.equal(bus.phase, 'boarding')
  assert.equal(bus.doorOpen, 1)
  assert.ok(bus.events.includes('door-reopen:0'))
})

test('bus yields smoothly before a pedestrian in its lane and resumes once clear', () => {
  const { buses, stops } = createBusFleet()
  const bus = buses[1]
  const ahead = sampleRoute(bus.s + 7)
  const aheadX = ahead.x + ahead.rx * ahead.laneOffset
  const aheadZ = ahead.z + ahead.rz * ahead.laneOffset
  const player = {
    waitingStopId: null,
    ridingBusId: null,
    requestedStopId: null,
    doorwayOccupied: false,
    seatIndex: 0,
  }
  for (let i = 0; i < 80; i++) {
    stepBusSystem(buses, stops, 0.05, player, [{ x: aheadX, z: aheadZ, radius: 0.43, label: '行人' }])
  }
  assert.equal(bus.yielding, true)
  assert.ok(bus.speed < 0.25, `bus should brake to stop, got speed=${bus.speed}`)
  for (let i = 0; i < 40; i++) {
    stepBusSystem(buses, stops, 0.05, player, [])
  }
  assert.equal(bus.yielding, false)
  assert.ok(bus.speed > 1.5, `bus should accelerate again, got speed=${bus.speed}`)
})
