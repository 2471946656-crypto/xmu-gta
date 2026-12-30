import * as T from 'three'
import { mix, polygonDistance, type Point } from './landform'
import { stage, bridge, ramp, walls, rails, aisle } from './MY_Furong.json'

// The stone audience fan in AcademicSports opens towards +X. Turn the
// entire packed node towards the water stage, around the plinth centre
// (the centre of its Meshopt bounding box is offset by 1.65 metres).
export function faceStage(halls: T.Object3D) {
  const island = halls.getObjectByName('Music_MusicalIsland')!
  const turn = new T.Matrix4().makeRotationY(-Math.PI / 2)
  turn.multiply(new T.Matrix4().makeTranslation(-417, 0, 99))
  turn.premultiply(new T.Matrix4().makeTranslation(417, 0, -99))
  island.applyMatrix4(turn)
  island.updateWorldMatrix(true, true)
  return island
}

const outline = stage.outline.map(([x, z]): Point => [x, z])
const [[heel, low], [lip, high]] = ramp.ends
const first = bridge.sections[0][0], last = bridge.sections[bridge.sections.length - 1][0]

const foot = aisle.steps[0][0], rear = aisle.steps[aisle.steps.length - 1][1]

export function furongFloor(x: number, z: number) {
  const d = aisle.z - z
  if (d >= foot && d <= rear && Math.abs(x - aisle.x) < aisle.half)
    return aisle.steps.find(([, end]) => d <= end)![2]
  if (x >= first && x <= last && Math.abs(z - bridge.z) <= bridge.half) {
    // Interpolate between the actual deck joints, including the last one.
    const n = bridge.sections.length - 1
    const i = Math.min(n - 1, Math.floor((x - first) * n / (last - first)))
    const [a, y] = bridge.sections[i], [b, h] = bridge.sections[i + 1]
    return mix(y, h, (x - a) / (b - a))
  }
  if (z < heel || z > -72 || Math.abs(x - ramp.x) > 15) return
  if (z <= lip && Math.abs(x - ramp.x) <= ramp.half)
    return mix(low, high, (z - heel) / (lip - heel))
  if (polygonDistance(x, z, outline) <= 0) return stage.height
}

// undefined delegates to the existing terrain and water checks. A clear
// deck explicitly overrides the shoreline only inside its own footprint.
export function furongObstacle(x: number, z: number, r: number) {
  const along = aisle.z - z, side = Math.abs(x - aisle.x)
  // Pass between the rails from either end, including the section
  // spanning three seat widths. Keep the unused seats solid.
  if (along > foot - r && along < rear + r && side < aisle.half + r) {
    if (side + r + .05 > aisle.rail) return '阶梯扶手'
    return ''
  }
  const cross = Math.abs(z - bridge.z)
  if (x >= first - r && x <= last + r && cross <= bridge.half + r) {
    if (Math.abs(cross - bridge.rail) < r + .1) return '桥栏'
    if (x >= first && x <= last && cross < bridge.rail) return ''
  }
  if (z < heel - r || z > -72 + r || Math.abs(x - ramp.x) > 15 + r) return
  if (walls.some(([a, b, w, d]) => Math.abs(x - a) < w / 2 + r && Math.abs(z - b) < d / 2 + r))
    return '后台'
  for (const [a, b, c, d] of rails) {
    const dx = c - a, dz = d - b
    const t = Math.max(0, Math.min(1, ((x - a) * dx + (z - b) * dz) / (dx * dx + dz * dz)))
    if ((x - a - t * dx) ** 2 + (z - b - t * dz) ** 2 < (r + .05) ** 2) return '栏杆'
  }
  if (Math.abs(x - ramp.x) <= ramp.half - r && z <= lip + r && z >= heel) return ''
  const d = polygonDistance(x, z, outline)
  if (Math.abs(d) < r || (z <= lip && Math.abs(Math.abs(x - ramp.x) - ramp.half) < r && z >= heel - r))
    return '台沿'
  if (d <= 0) return ''
}

// This lake ring is counterclockwise in the X/Z survey plane. Plant
// outside its right-hand normal, keeping both bridge approaches clear.
type Plant = { x: number; z: number; scale: number }
type Fixture = 'Tree_Camphor' | 'Lamp_Lawn'
export const shoreGarden: (Plant & { name: Fixture })[] = []
export const lowBeds: Plant[] = []

// A camera sweep probes every 16 cm. Index each trunk, shrub and lamp
// once and include neighbouring 16 m cells when a probe crosses a seam.
const cells = new Map<number, [number, number, number][]>()
let largest = 0
function place(name: Fixture | 'Shrub', x: number, z: number, scale: number) {
  if (name === 'Shrub') lowBeds.push({ x, z, scale })
  else shoreGarden.push({ name, x, z, scale })
  const radius = name === 'Lamp_Lawn' ? .134 : (name === 'Shrub' ? .38 : .3) * scale
  largest = Math.max(largest, radius)
  const key = Math.floor(x / 16) * 128 + Math.floor(z / 16)
  const row = cells.get(key) ?? []
  row.push([x, z, radius])
  cells.set(key, row)
}

export function shoreObstacle(x: number, z: number, r: number) {
  const d = r + largest
  for (let i = Math.floor((x-d) / 16); i <= Math.floor((x+d) / 16); i++)
    for (let j = Math.floor((z-d) / 16); j <= Math.floor((z+d) / 16); j++) {
      const row = cells.get(i * 128 + j)
      if (row) for (const [a, b, radius] of row)
        if ((x-a)**2 + (z-b)**2 < (r+radius)**2) return true
    }
  return false
}

export function lineShore(
  points: readonly Point[], distance: (x: number, z: number, reach: number) => number,
  blocked: (x: number, z: number, r: number) => string,
) {
  // Group low foliage just inside the tree line, on the inland side of
  // the path. Reserve space for the handrails and for the lit approaches.
  function shrub(x: number, z: number) {
    if (x > first - 8 && x < last + 8 && Math.abs(z - bridge.z) < 6) return
    if (distance(x, z, 8) < 5.5 || blocked(x, z, .48)) return
    place('Shrub', x, z, 1.42 + .43 * Math.sin(4*x+z))
  }
  for (const [gap, offset] of [[21, 0], [33, 9]]) {
    let next = offset
    for (let i = 0; i < points.length; i++) {
      const [x0, z0] = points[i]
      const [x1, z1] = points[(i + 1) % points.length]
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz)
      for (; next < len; next += gap) {
        const tree = offset > 0
        const d = tree ? 8.4 + Math.sin(5*i) : 4.75
        let x = x0 + (dx*next + dz*d)/len, z = z0 + (dz*next - dx*d)/len
        if (Math.abs(x - ramp.x) < 21 && z < -67) continue
        if (!tree && x < 289 && z > 100 && z < 133) continue
        // Leave ten metres of run-out at either end, including the
        // follow camera's turning circle. Slide a tree along its own
        // bank segment without changing its setback from the water.
        if (x > first - 10 && x < last + 10 && Math.abs(z - bridge.z) < 5) {
          if (!tree || Math.abs(dz) < .5 * len) continue
          const shift = (bridge.z + (z < bridge.z ? -5 : 5) - z) / dz
          if (next + shift * len < 0 || next + shift * len > len) continue
          x += dx * shift
          z += dz * shift
        }
        if (Math.abs(distance(x, z, 11) - d) > (tree ? 1.72 : .43) || blocked(x, z, tree ? 3 : .95)) continue
        if (shoreGarden.some((p) => Math.hypot(x - p.x, z - p.z) < 5)) continue
        place(tree ? 'Tree_Camphor' : 'Lamp_Lawn', x, z, tree ? 1.68+.32*Math.sin(x+z) : 1)
        if (tree) for (const t of [-1.36, 0, 1.36])
          shrub(x + (dx*t - dz*1.72)/len, z + (dz*t + dx*1.72)/len)
      }
      next -= len
    }
  }
  // Frame the upper walk. Keep trunks outside both the centre aisle
  // and the cross path that meets the two existing building aprons.
  for (const sign of [-1, 1]) {
    for (const [offset, z] of [[15, -130], [7, -141], [18, -158], [5.5, -164]]) {
      const x = aisle.x + sign*offset
      if (!blocked(x, z, 3))
        place('Tree_Camphor', x, z, 1.51 + .19*Math.cos(x+z))
    }
    for (const z of [-126, -127.4, -128.8, -139, -140.4, -141.8]) shrub(aisle.x + sign*3.76, z)
    for (const z of [-122, -134, -146]) {
      const x = aisle.x + sign*2.52
      if (!blocked(x, z, .84)) place('Lamp_Lawn', x, z, 1)
    }
  }
}
