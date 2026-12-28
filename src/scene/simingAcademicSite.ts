import plan from './simingAcademic.json' with { type: 'json' }
import { coreWings } from './simingCoreSite'
import { clearsRoads, contains, lakes, xs, zs, type Terrain } from './simingTerrain'

export type Entrance = {
  edge: number
  x: number
  z: number
  nx: number
  nz: number
  angle: number
  width: number
  depth: number
  tread: number
  steps: number
  rise: number
  baseZ?: number
  plaque?: number
}

export type AcademicBuilding = {
  id: string
  osm: string
  name: string
  group: string
  archetype: string
  floors: number
  floorH: number
  roof: string
  area: number
  cx: number
  cz: number
  h: number
  hMin: number
  hMax: number
  minRoadDist: number
  poly: number[][]
  entrance: Entrance | null
  extraEntrances: Entrance[]
  minX: number
  maxX: number
  minZ: number
  maxZ: number
}

function bbox(poly: number[][]) {
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity
  for (const [x, z] of poly) {
    if (x < minX) minX = x
    if (x > maxX) maxX = x
    if (z < minZ) minZ = z
    if (z > maxZ) maxZ = z
  }
  return { minX, maxX, minZ, maxZ }
}

export const academicBuildings: AcademicBuilding[] = plan.buildings.map((b) => ({
  ...b,
  entrance: (b.entrance ?? null) as Entrance | null,
  extraEntrances: (b.extraEntrances ?? []) as Entrance[],
  ...bbox(b.poly),
}))

export const libraryPool = plan.pool
  ? { ...plan.pool, ...bbox(plan.pool.poly) }
  : null

const allMinX = Math.min(...academicBuildings.map((b) => b.minX), libraryPool?.minX ?? Infinity) - 12
const allMaxX = Math.max(...academicBuildings.map((b) => b.maxX), libraryPool?.maxX ?? -Infinity) + 12
const allMinZ = Math.min(...academicBuildings.map((b) => b.minZ), libraryPool?.minZ ?? Infinity) - 12
const allMaxZ = Math.max(...academicBuildings.map((b) => b.maxZ), libraryPool?.maxZ ?? -Infinity) + 12

/** Signed Euclidean distance from (x, z) to a simple polygon (< 0 inside, > 0 outside). */
export function polySignedDistance(x: number, z: number, poly: number[][]) {
  let inside = false
  let minD2 = Infinity
  const n = poly.length
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = poly[j][0], az = poly[j][1]
    const bx = poly[i][0], bz = poly[i][1]
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) {
      inside = !inside
    }
    const ux = bx - ax, uz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz || 1)))
    const dx = x - ax - ux * t, dz = z - az - uz * t
    const d2 = dx * dx + dz * dz
    if (d2 < minD2) minD2 = d2
  }
  const d = Math.sqrt(minD2)
  return inside ? -d : d
}

function allEntrances(b: AcademicBuilding): Entrance[] {
  return b.entrance ? [b.entrance, ...b.extraEntrances] : b.extraEntrances
}

/** Check pedestrian/vehicle/tree obstacle against all 69 footprints, portico columns, and pool curb. */
export function academicObstacle(x: number, z: number, r = 0.43): string {
  if (x < allMinX - r || x > allMaxX + r || z < allMinZ - r || z > allMaxZ + r) return ''
  for (const b of academicBuildings) {
    if (x < b.minX - r - 3 || x > b.maxX + r + 3 || z < b.minZ - r - 3 || z > b.maxZ + r + 3) continue
    if (polySignedDistance(x, z, b.poly) < r) return b.id
    for (const ent of allEntrances(b)) {
      const c = Math.cos(ent.angle), s = Math.sin(ent.angle)
      const dx = x - ent.x, dz = z - ent.z
      const u = dx * c - dz * s
      const dOut = dx * s + dz * c
      if (dOut < -0.5 || dOut > ent.depth + r + 0.5 || Math.abs(u) > ent.width * 0.5 + r + 0.6) continue
      const topLandingD = Math.max(0.75, ent.depth - (ent.steps - 1) * ent.tread)
      const canopyD = Math.min(ent.depth, 2.25)
      const canopyW = Math.min(ent.width + 0.8, b.archetype === 'library' ? 12.2 : ent.width + 0.6)
      const colD = Math.max(0.46, Math.min(topLandingD - 0.2, canopyD - 0.28))
      const pairs = canopyW >= 9.0 ? [-0.4, -0.18, 0.18, 0.4] : [-0.36, 0.36]
      for (const f of pairs) {
        if (Math.hypot(u - f * canopyW, dOut - colD) < r + 0.29) return '门柱'
      }
      // Side cheek walls flanking the stair flight
      if (dOut >= 0 && dOut <= ent.depth + 0.09 && Math.abs(Math.abs(u) - (ent.width * 0.5 + 0.2)) < r + 0.2) {
        return '门阶栏墙'
      }
    }
  }
  if (libraryPool) {
    if (
      x >= libraryPool.minX - r - 1 &&
      x <= libraryPool.maxX + r + 1 &&
      z >= libraryPool.minZ - r - 1 &&
      z <= libraryPool.maxZ + r + 1 &&
      polySignedDistance(x, z, libraryPool.poly) < r + 0.45
    ) {
      return '水景池'
    }
  }
  return ''
}

/** Exact stair-tread walking elevation matching add_entrance_portico() in sm_academic_hero.py. */
export function academicSurface(x: number, z: number): number | undefined {
  if (x < allMinX || x > allMaxX || z < allMinZ || z > allMaxZ) return undefined
  for (const b of academicBuildings) {
    if (!b.entrance && !b.extraEntrances.length) continue
    if (x < b.minX - 4 || x > b.maxX + 4 || z < b.minZ - 4 || z > b.maxZ + 4) continue
    for (const ent of allEntrances(b)) {
      const c = Math.cos(ent.angle), s = Math.sin(ent.angle)
      const dx = x - ent.x, dz = z - ent.z
      const u = dx * c - dz * s
      const dOut = dx * s + dz * c
      if (Math.abs(u) > ent.width * 0.5 || dOut < 0 || dOut > ent.depth) continue
      const baseZ = ent.baseZ ?? b.h
      const topLanding = ent.depth - (ent.steps - 1) * ent.tread
      if (dOut <= topLanding) return baseZ + ent.steps * ent.rise
      const idx = Math.min(ent.steps - 1, Math.max(0, Math.floor((ent.depth - dOut) / ent.tread)))
      return baseZ + (idx + 1) * ent.rise
    }
  }
  return undefined
}

function nearCoreWing(x: number, z: number, margin: number) {
  for (const w of coreWings) {
    const dx = x - w.x, dz = z - w.z
    if (Math.abs(dx) > 66 + margin || Math.abs(dz) > 66 + margin) continue
    const u = Math.abs(dx * w.c - dz * w.s) - w.L / 2
    const v = Math.abs(dx * w.s + dz * w.c) - w.D / 2
    if (Math.max(u, v) < margin) return true
  }
  return false
}

/** Smoothly settle level pads for all 69 buildings and the Library pool without touching any road vertex. */
export function settleAcademic(terrain: Terrain) {
  const { heights } = terrain
  const roadMargin = Math.SQRT2 * 4 // Protects every 4 m triangle sharing an edge with any road.
  for (let j = 0; j < zs.length; j++) {
    const z = zs[j]
    if (z < allMinZ || z > allMaxZ) continue
    for (let i = 0; i < xs.length; i++) {
      const x = xs[i]
      if (x < allMinX || x > allMaxX) continue
      let bestDist = Infinity
      let target = 0
      for (const b of academicBuildings) {
        if (x < b.minX - 10 || x > b.maxX + 10 || z < b.minZ - 10 || z > b.maxZ + 10) continue
        const d = polySignedDistance(x, z, b.poly)
        if (d < bestDist) {
          bestDist = d
          target = b.h
        }
      }
      if (
        libraryPool &&
        x >= libraryPool.minX - 8 &&
        x <= libraryPool.maxX + 8 &&
        z >= libraryPool.minZ - 8 &&
        z <= libraryPool.maxZ + 8
      ) {
        const dp = polySignedDistance(x, z, libraryPool.poly)
        if (dp < bestDist) {
          bestDist = dp
          target = dp < -0.5 ? libraryPool.h - 0.15 : libraryPool.h
        }
      }
      if (bestDist > 10) continue
      if (!clearsRoads(x, z, roadMargin)) continue
      if (lakes.some((l) => contains(l.points, x, z))) continue
      if (nearCoreWing(x, z, 9)) continue
      const k = Math.min(1, Math.max(0, (10 - bestDist) / 5))
      const idx = i + j * xs.length
      heights[idx] += (target - heights[idx]) * k * k * (3 - 2 * k)
    }
  }
}

/** Paint warm granite plazas and building aprons onto Siming ground atlases (canvas X = z East, Y = x North). */
export function academicPaths(c: CanvasRenderingContext2D) {
  c.save()
  c.fillStyle = '#d6cebb'
  c.strokeStyle = '#d6cebb'
  c.lineJoin = 'round'
  c.lineCap = 'round'

  // Curated campus plazas linking landmark forecourts cleanly to streets
  const plazas: [number, number, number, number][] = [
    [234, 118, 28, 102], // Library West Promenade (between road & Library steps)
    [156, 86, 98, 128], // Chemistry-Economics-Library garden court
    [300, -18, 60, 88], // Nanqiang & Songen eastern court
    [-26, -104, 28, 66], // Visitor Center Qunxian Gate forecourt
    [470, 260, 108, 170], // Guoguang 1-3 hillside terrace apron
  ]
  for (const [pz, px, pw, ph] of plazas) {
    c.fillRect(pz, px, pw, ph)
  }

  // Soft building stone apron around every exact OSM polygon
  c.lineWidth = 4.6
  for (const b of academicBuildings) {
    c.beginPath()
    b.poly.forEach(([x, z], idx) => {
      if (idx === 0) c.moveTo(z, x)
      else c.lineTo(z, x)
    })
    c.lineTo(b.poly[0][1], b.poly[0][0])
    c.stroke()
    c.fill()
  }
  c.restore()
}
