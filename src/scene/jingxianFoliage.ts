export type FoliageItem = {
  name: string
  x: number
  z: number
  heading: number
  scale: number
  tint: number
}

const TREES = [
  'Kit_Tree_Camphor',
  'Kit_Tree_Delonix',
  'Kit_Tree_Delonix_Bloom',
  'Kit_Tree_Palm',
] as const

const TINTS = [0xffffff, 0xf1f8e8, 0xfbf4e4, 0xe7f2df, 0xfff7ee]
const JUNCTIONS = [-12, -81, -152, -235, -332]
// Underground garage ramps (P1-P4) from OSM corners: [mouthX, y, dirX].
const PORTAL_ZONES: [number, number, number][] = [
  [20.0, 166.9, 1],
  [257.5, 167.0, -1],
  [18.2, 66.3, 1],
  [257.0, 29.0, -1],
]
const EAST_STAIRS = [113.7, 162.3]

function hash(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123
  return s - Math.floor(s)
}

function nearJunction(z: number, pad = 11.5) {
  return JUNCTIONS.some((j) => Math.abs(z - j) < pad)
}

function clearOfCourtGate(x: number, z: number) {
  return !(x > 18 && z > -266 && z < -254)
}

function clearOfPortals(x: number, z: number, pad = 2.8) {
  for (const [mx, my, dx] of PORTAL_ZONES) {
    const lo = Math.min(mx, mx + dx * 15) - (dx > 0 ? pad + 1.5 : pad)
    const hi = Math.max(mx, mx + dx * 15) + (dx < 0 ? pad + 1.5 : pad)
    if (x > lo && x < hi && Math.abs(z + my) < 2.2 + pad) return false
  }
  for (const cx of EAST_STAIRS) {
    if (Math.abs(x - cx) < 3.6 && z > -43 && z < -31) return false
  }
  if (x > 228 && x < 252 && Math.abs(z + 112) < 7.2) return false
  return true
}

export function buildJingxianFoliage(): FoliageItem[] {
  const items: FoliageItem[] = []
  let seed = 1

  const addTree = (name: string, x: number, z: number, minScale = 0.88, maxScale = 1.18) => {
    const r = hash(seed++)
    const r2 = hash(seed++)
    items.push({
      name,
      x: +x.toFixed(2),
      z: +z.toFixed(2),
      heading: +(r * Math.PI * 2).toFixed(3),
      scale: +(minScale + r2 * (maxScale - minScale)).toFixed(3),
      tint: TINTS[seed % TINTS.length],
    })
  }

  const addShrubCluster = (cx: number, cz: number, count: number, spread: number) => {
    for (let i = 0; i < count; i++) {
      const a = hash(seed++) * Math.PI * 2
      const d = (0.35 + hash(seed++) * 0.65) * spread
      const x = cx + Math.cos(a) * d * 0.45
      const z = cz + Math.sin(a) * d
      if (Math.abs(x) < 15.1 || nearJunction(z, 10.5) || !clearOfCourtGate(x, z) || !clearOfPortals(x, z, 1.4)) continue
      items.push({
        name: 'Kit_Shrub',
        x: +x.toFixed(2),
        z: +z.toFixed(2),
        heading: +(hash(seed++) * Math.PI * 2).toFixed(3),
        scale: +(0.78 + hash(seed++) * 0.46).toFixed(3),
        tint: TINTS[(seed + i) % TINTS.length],
      })
    }
  }

  // 1) Primary Jingxian Road boulevard trees outside the 13.8 m sidewalk.
  //    Alternates Camphor, Delonix, blooming Delonix and Royal Palm.
  for (let i = 0, z = -30; z >= -312; z -= 18, i++) {
    if (nearJunction(z, 11.5)) continue
    // North lawn row (x = +17.2): clear of sidewalk (+13.8), basketball fence (+25.94), and P1/P3 ramps.
    if (clearOfCourtGate(17.2, z) && clearOfPortals(17.2, z, 2.2)) {
      const jitter = (hash(seed++) - 0.5) * 1.4
      const tx = 17.2 + jitter * 0.6
      const tz = z + jitter
      if (clearOfPortals(tx, tz, 2.0)) {
        const species = TREES[i % 4]
        addTree(species, tx, tz)
        if (i % 2 === 0) addShrubCluster(16.1, z + 3.2, 3, 2.2)
        else addShrubCluster(16.2, z - 2.6, 2, 1.8)
      }
    }
    // South lawn row (x = -17.2): clear of sidewalk (-13.8) and Lab 5 steps (-31.28).
    const zSouth = z - 7
    if (zSouth >= -314 && !nearJunction(zSouth, 11.5)) {
      const jitter = (hash(seed++) - 0.5) * 1.4
      const species = TREES[(i + 2) % 4]
      addTree(species, -17.2 + jitter * 0.6, zSouth + jitter)
      if (i % 2 === 1) addShrubCluster(-16.0, zSouth + 2.8, 3, 2.1)
    }
  }

  // 2) Second-row stadium frontage grove (x = 24.5..30, z = -34..-168, clear of P1/P3 ramps).
  for (let i = 0, z = -36; z >= -166; z -= 22, i++) {
    if (nearJunction(z, 12)) continue
    const x = 25.5 + (i % 2) * 3.2 + (hash(seed++) - 0.5) * 1.6
    const tz = z + (hash(seed++) - 0.5) * 2.2
    if (!clearOfPortals(x, tz, 2.8)) continue
    const species = i % 3 === 0 ? 'Kit_Tree_Delonix_Bloom' : i % 3 === 1 ? 'Kit_Tree_Camphor' : 'Kit_Tree_Palm'
    addTree(species, x, tz, 0.96, 1.28)
    addShrubCluster(x - 1.8, z + 2.0, 2, 2.0)
  }

  // 2b) West stadium rim greenbelt & North Entrance Portal flanking canopy.
  const stadiumFrame: [string, number, number, number][] = [
    ['Kit_Tree_Camphor', 80, -187, 1.22],
    ['Kit_Tree_Delonix_Bloom', 102, -191, 1.18],
    ['Kit_Tree_Palm', 124, -188, 1.14],
    ['Kit_Tree_Camphor', 146, -192, 1.24],
    ['Kit_Tree_Delonix', 168, -188, 1.16],
    ['Kit_Tree_Delonix_Bloom', 190, -190, 1.18],
    ['Kit_Tree_Palm', 248, -94, 1.16],
    ['Kit_Tree_Delonix_Bloom', 250, -82, 1.18],
    ['Kit_Tree_Camphor', 252, -70, 1.2],
    ['Kit_Tree_Palm', 248, -130, 1.16],
    ['Kit_Tree_Delonix_Bloom', 250, -142, 1.18],
    ['Kit_Tree_Camphor', 252, -152, 1.2],
  ]
  for (const [name, x, z, scale] of stadiumFrame) {
    if (!clearOfPortals(x, z, 2.8)) continue
    items.push({
      name,
      x,
      z,
      heading: +(hash(seed++) * Math.PI * 2).toFixed(3),
      scale,
      tint: TINTS[seed % TINTS.length],
    })
    addShrubCluster(x, z + (z < -112 ? -2.2 : 2.2), 2, 2.0)
  }

  // 3) South setback shade row fronting Lab 5# and He Mu (x = -24.5..-26.8, clear of -31.28 steps).
  for (let i = 0, z = -42; z >= -304; z -= 28, i++) {
    if (nearJunction(z, 12)) continue
    const x = -24.6 - (i % 2) * 1.8
    const species = i % 2 === 0 ? 'Kit_Tree_Camphor' : 'Kit_Tree_Delonix_Bloom'
    addTree(species, x, z + (hash(seed++) - 0.5) * 2.0, 0.95, 1.22)
  }

  // 4) Pocket grove between the track oval (z >= -174) and basketball courts (z <= -216).
  const pocket: [string, number, number, number][] = [
    ['Kit_Tree_Delonix_Bloom', 29, -184, 1.18],
    ['Kit_Tree_Camphor', 36, -193, 1.22],
    ['Kit_Tree_Palm', 31, -203, 1.12],
    ['Kit_Tree_Delonix', 45, -186, 1.15],
    ['Kit_Tree_Palm', 49, -199, 1.08],
    ['Kit_Tree_Camphor', 56, -191, 1.24],
    ['Kit_Tree_Delonix_Bloom', 42, -206, 1.16],
  ]
  for (const [name, x, z, scale] of pocket) {
    items.push({
      name,
      x,
      z,
      heading: +(hash(seed++) * Math.PI * 2).toFixed(3),
      scale,
      tint: TINTS[seed % TINTS.length],
    })
    addShrubCluster(x - 1.5, z + 1.5, 2, 2.2)
  }

  // 5) East Gate flanking lawns framing the terracotta guardhouses.
  const gateFlank: [string, number, number, number][] = [
    ['Kit_Tree_Palm', 35, -3, 1.12],
    ['Kit_Tree_Delonix_Bloom', 42, 4, 1.16],
    ['Kit_Tree_Camphor', 49, -6, 1.2],
    ['Kit_Tree_Palm', -35, -3, 1.1],
    ['Kit_Tree_Delonix_Bloom', -42, 4, 1.14],
    ['Kit_Tree_Camphor', -49, -6, 1.18],
    ['Kit_Tree_Delonix', 38, 12, 1.08],
    ['Kit_Tree_Delonix', -38, 12, 1.06],
  ]
  for (const [name, x, z, scale] of gateFlank) {
    items.push({
      name,
      x,
      z,
      heading: +(hash(seed++) * Math.PI * 2).toFixed(3),
      scale,
      tint: TINTS[seed % TINTS.length],
    })
  }

  return items
}
