import assert from 'node:assert/strict'
import * as T from 'three'
import plan from '../../src/scene/MY_TrackStand.json' with { type: 'json' }
import sites from '../../tools/terrain/sites.json' with { type: 'json' }

export function checkGrandstand(sports, root, stops, floor, obstruction, land, polygonDistance) {
  const outline = sites[25].features.find((f) => f.osm === 'way/616496734').points
  const geometry = new Set()
  for (const part of sports.children.filter((o) => o.name.startsWith('Stand_')))
    part.traverse((o) => { if (o.isMesh) geometry.add(o.geometry) })
  const pieces = root.children.filter((o) => geometry.has(o.geometry))
  assert(pieces.length && pieces.every((o) => o.isInstancedMesh && o.receiveShadow && o.castShadow))
  assert(pieces.some((o) => o.count === 6), 'linked seating bays')
  const frame = new T.Matrix4(), point = new T.Vector3()
  let outside = -Infinity, nearest = Infinity
  for (const part of pieces) {
    const pos = part.geometry.getAttribute('position')
    for (let i = 0; i < part.count; i++) {
      part.getMatrixAt(i, frame)
      for (let j = 0; j < pos.count; j++) {
        const { x, z } = point.fromBufferAttribute(pos, j).applyMatrix4(frame)
        outside = Math.max(outside, polygonDistance(x, z, outline))
        nearest = Math.min(nearest, z - 349) // existing running surface ends here
        assert(Math.abs(land.height(x, z) - plan.base) < .001)
      }
    }
  }
  assert(outside < .08 && nearest > 8, 'stand footprint ' + [outside, nearest])

  // A small or incomplete canopy could pass the vertex containment check.
  // Sample the OSM interior every metre, above the seats and the columns.
  const canopy = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 6)
  const xs = outline.map(([x]) => x), zs = outline.map(([, z]) => z)
  let covered = 0, interior = 0
  for (let x = Math.floor(Math.min(...xs)) + .5; x <= Math.max(...xs); x++) {
    for (let z = Math.floor(Math.min(...zs)) + .5; z <= Math.max(...zs); z++) {
      if (polygonDistance(x, z, outline) > 0) continue
      canopy.ray.origin.set(x, plan.base + 12, z)
      if (canopy.intersectObjects(pieces, false).length) covered++
      interior++
    }
  }
  assert(covered > .95 * interior, 'stand roof coverage ' + [covered, interior])

  const c = 1 / Math.hypot(1, plan.slope), s = c * plan.slope
  const world = (u, v) => [plan.x + u*c - v*s, plan.z + u*s + v*c]
  const down = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, .6)
  const up = new T.Raycaster(new T.Vector3(), new T.Vector3(0, 1, 0), 0, 12)
  let contacts = 0, maxError = 0, clearance = Infinity
  function contact(u, v) {
    const [x, z] = world(u, v), y = floor(x, z)
    assert(!obstruction(x, z), 'obstructed stand passage ' + [u, v])
    down.ray.origin.set(x, y + .24, z)
    const hit = down.intersectObjects(pieces, false)[0]
    assert(hit && Math.abs(hit.point.y - y) < .004, 'stand contact ' + [u, v, y, hit?.point.y])
    maxError = Math.max(maxError, Math.abs(hit.point.y - y))
    up.ray.origin.set(x, y + .1, z)
    const soffit = up.intersectObjects(pieces, false)[0]
    assert(soffit && soffit.point.y - y > 3, 'canopy clearance ' + [u, v, soffit?.point.y, y])
    clearance = Math.min(clearance, soffit.point.y - y)
    contacts++
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < plan.bays; i++) {
      const u = plan.podium + i * plan.bay
      for (let j = 0; j < plan.rows; j++) {
        contact(side * (u + (plan.bay + plan.aisle)/2), plan.front + (j+.5)*plan.tread)
        for (const d of [.25, .75])
          contact(side * (u + plan.aisle/2), plan.front + (j+d)*plan.tread)
      }
    }
    assert(obstruction(...world(side * plan.endPost, 1.6)))
    assert(!obstruction(...world(side * plan.endPost, -.2)))
  }
  for (let u = -31; u <= 31; u += .5) contact(u, 2.9)
  contact(0, 0)
  assert(obstruction(...world(0, plan.front)) && obstruction(...world(0, 4)))
  // Check an actual follow-camera ray over the back rail. A column and
  // the canopy still stop the camera, and the rail still stops walking.
  const top = plan.base + plan.rows * plan.rise
  const camera = (u, v, y) => {
    const [x, z] = world(u, v)
    return obstruction(x, z, .16, y - floor(x, z))
  }
  assert(obstruction(...world(-5, 4)) && camera(-5, 4, top + .8))
  assert(camera(0, plan.rear - .37, top + 1.64) && camera(-5, 3, top + 3.2))
  for (let d = .4; d < 4.9; d += .16) assert(!camera(-5, 3 + d, top + 1.64))
  // Replay a sprint from the new stop, with the same axis order and
  // 100 ms cap as the outdoor controller. Descend without a teleport.
  const [, a, b, yaw] = stops.find(([label]) => label === '运动场看台')
  let x = a, z = b
  for (const sign of [1, -1]) {
    for (let i = 0; i < 92; i++) {
      const u = x + sign * .5 * Math.cos(yaw), v = z + sign * .5 * Math.sin(yaw)
      assert(!obstruction(u, z) && Math.abs(floor(u, z) - floor(x, z)) < .35)
      assert(!obstruction(u, v) && Math.abs(floor(u, v) - floor(u, z)) < .35)
      x = u
      z = v
    }
    if (sign > 0) assert(Math.abs(floor(x, z) - plan.base - plan.rows * plan.rise) < .001)
  }
  assert(Math.hypot(x - a, z - b) < .001)
  console.log('Grandstand', { contacts, maxError, clearance, outside, nearest, covered, interior })
}
