import survey from './survey-siming.json' with { type: 'json' }

export const { xs, zs, origin, roads, decks, lakes, field } = survey
export const sea = -survey.datum
export type XY = readonly number[]

// x varies fastest. Use the same diagonal as the renderer even on the coarser
// background cells. No longitude, global offsets or other campus data here.
function interval(axis: number[], p: number) {
  let lo = 0,
    hi = axis.length - 1
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1
    if (axis[mid] > p) hi = mid
    else lo = mid
  }
  return lo
}
export async function loadTerrain() {
  const bytes = Uint8Array.from(atob(survey.heights), (c) => c.charCodeAt(0))
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  const dv = new DataView(await new Response(stream).arrayBuffer())
  if (dv.byteLength !== xs.length * zs.length * 2) throw Error('Incomplete Siming elevation data')
  const heights = new Float32Array(xs.length * zs.length)
  let cm = 0
  for (let i = 0; i < heights.length; i++) {
    cm += dv.getInt16(i * 2, true)
    heights[i] = cm * 0.01
  }
  function ground(x: number, z: number) {
    const i = interval(xs, x),
      j = interval(zs, z)
    const u = Math.max(0, Math.min(1, (x - xs[i]) / (xs[i + 1] - xs[i])))
    const v = Math.max(0, Math.min(1, (z - zs[j]) / (zs[j + 1] - zs[j])))
    const a = i + j * xs.length,
      b = a + xs.length
    return u + v <= 1
      ? heights[a] * (1 - u - v) + heights[a + 1] * u + heights[b] * v
      : heights[b + 1] * (u + v - 1) + heights[b] * (1 - u) + heights[a + 1] * (1 - v)
  }
  return { heights, ground }
}
export type Terrain = Awaited<ReturnType<typeof loadTerrain>>

export function contains(points: XY[], x: number, z: number) {
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = points[i],
      [c, d] = points[j]
    if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) inside = !inside
  }
  return inside
}

export function* walkLine(points: XY[], spacing: number) {
  let next = 0
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1],
      dx = points[i][0] - x,
      dz = points[i][1] - z
    const length = Math.hypot(dx, dz)
    if (!length) continue
    while (next < length) {
      yield { x: x + (dx * next) / length, z: z + (dz * next) / length, nx: -dz / length, nz: dx / length }
      next += spacing
    }
    next -= length
  }
}

// Project onto each *finite* road segment. The end caps matter around
// T-junctions where the road paint extends beyond the last way node.
export function clearsRoads(x: number, z: number, radius: number) {
  for (const { width, points } of roads) {
    const clearance = width / 2 + radius
    for (let i = 1; i < points.length; i++) {
      const [a, b] = points[i - 1],
        u = points[i][0] - a,
        v = points[i][1] - b
      const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)))
      if ((x - a - u * t) ** 2 + (z - b - v * t) ** 2 < clearance ** 2) return false
    }
  }
  return true
}

// The viaduct remains a second height layer. The two branch points use
// precisely the same elevations as the through lanes.
export function viaduct({ ground }: Terrain) {
  return decks.map(({ width, points }, id) => {
    const road = points.flatMap(([x, z], i) => {
      if (!i) return [{ x, z, y: 0 }]
      const [u, v] = points[i - 1],
        n = Math.ceil(Math.hypot(x - u, z - v) / 5)
      return Array.from({ length: n }, (_, j) => {
        const t = (n - j - 1) / n
        return { x: x + (u - x) * t, z: z + (v - z) * t, y: 0 }
      })
    })
    const start = road[0],
      end = road[road.length - 1]
    const d = road.map((p, i) => (i ? Math.hypot(p.x - road[i - 1].x, p.z - road[i - 1].z) : 0))
    const length = d.reduce((a, b) => a + b)
    const smooth = (t: number) => {
      t = Math.max(0, Math.min(t, 1))
      return t * t * (3 - 2 * t)
    }
    const west = ground(start.x, start.z),
      east = ground(end.x, end.z)
    let s = 0
    road.forEach((p, i) => {
      s += d[i]
      if (id < 2) {
        const clearance = sea + 11 + 4.5 * smooth((p.z - 450) / 150)
        // The eastern approach climbs across a hillside above Boxue Road.
        // Gain height early so the deck clears the full road, including its shoulders.
        const near = id === 1 ? 1 - (1 - Math.min(s / 135, 1)) ** 2 : smooth(s / 140)
        const far = smooth((length - s) / 140)
        p.y = (1 - near) * west + (1 - far) * east + near * far * clearance
      } else if (id === 2) {
        // The east ramp overlaps the viaduct for ~45 m. Leave another
        // span level before returning to the original profile.
        const delay = 52 * (1 - smooth((s - 52) / 130))
        const t = smooth((s - delay) / length)
        p.y = (sea + 15.5) * (1 - t) + east * t
      } else {
        // The west ramp must pass *under* the viaduct at s ≈ 50–97 m,
        // then *over* Daxue Road at s ≈ 140–175 m before joining the deck.
        const t = smooth((s - 39) / 157)
        p.y = west * (1 - t) + (sea + 15.5) * t
      }
      const k = id === 3 ? s : id === 2 ? length - s : Math.min(s, length - s)
      p.y = Math.max(p.y, ground(p.x, p.z) + 0.35 * smooth(k / 12))
    })
    // At the approaches the ground can rise across the carriageway. Sample
    // both tangents at bends; leave the level landing tied to the road.
    for (let i = 1; i < road.length - 1; i++) {
      const p = road[i]
      for (const q of [road[i - 1], road[i + 1]]) {
        const u = q.x - p.x,
          v = q.z - p.z,
          k = (width * 0.5) / Math.hypot(u, v)
        p.y = Math.max(p.y, ground(p.x + k * v, p.z - k * u) + 0.16, ground(p.x - k * v, p.z + k * u) + 0.16)
      }
    }
    return { road, width }
  })
}
