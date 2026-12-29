// Local landscape detailing, not new building or survey footprints.
// Reuse the kit's actual base dimensions for both placement and walking.
type Item = {
  name: 'Bench_Stone' | 'TreePit' | 'Lamp_Lawn' | 'Shrub' | 'Groundcover'
  x: number
  z: number
  rx: number
  rz: number
  angle: number
  scale?: number
  heightScale?: number
  tint?: [number, number, number]
}
// Same A3 footprint for the path field, the stone finish and the seating axis.
export const a3Plaza = { x: 155.5, z: -22, rx: 26.5, rz: 24 }
export const forecourt: Item[] = []
for (const side of [-1, 1]) {
  for (const x of [132, 144]) {
    const z = -0.137 * x + side * 17
    forecourt.push({ name: 'TreePit', x, z, rx: 0.75, rz: 0.75, angle: 0 })
  }
  for (const x of [137, 149, 161]) {
    const z = a3Plaza.z + side * 12.8
    forecourt.push(
      { name: 'Bench_Stone', x, z, rx: 0.98, rz: 0.36, angle: side < 0 ? 0 : Math.PI },
      { name: 'TreePit', x: x + 1.86, z, rx: 0.75, rz: 0.75, angle: 0 },
      { name: 'Shrub', x: x + 1.86, z, rx: 0.48, rz: 0.48, angle: x + side },
      { name: 'Lamp_Lawn', x: x - 1.58, z, rx: 0.131, rz: 0.131, angle: 0 },
    )
  }
}

export const lawnLamps = forecourt.filter((p) => p.name === 'Lamp_Lawn')

// Keep the waterfront walk and the breaks between groups open.
export const lakeside: Item[] = [
  [277.7, 89.5], [276.9, 89.9], [276.2, 90.7],
  [271.8, 108], [272.2, 108.8], [272.4, 110],
  [272.5, 122], [273, 125], [273.8, 125.6],
].map(([x, z]) => ({ name: 'Shrub', x, z, rx: 0.48, rz: 0.48, angle: x * 0.63 + z }))

export function gardenObstacle(x: number, z: number, radius: number, clearance = 0) {
  const shore = x >= 271 - radius && x <= 279 + radius && z >= 89 - radius && z <= 127 + radius
  const island = Math.abs(x - median.x) <= 17 + radius && Math.abs(z - median.z) <= 7 + radius
  // The camera can orbit above the low planting. Walking still checks
  // the full footprint, as do camera probes near the ground on the slope.
  if (island && clearance > median.height + radius) return false
  if (!island && !shore && (x < 130 - radius || x > 164 + radius || z < -38 - radius || z > 1 + radius)) return false
  return (island ? beds : shore ? lakeside : forecourt).some((p) => {
    const dx = Math.max(0, Math.abs(x - p.x) - p.rx)
    const dz = Math.max(0, Math.abs(z - p.z) - p.rz)
    return dx * dx + dz * dz <= radius * radius
  })
}

// The two entrance roads bend together. Work along their shared bearing
// for the last 32 m, leaving both the sightline and a cross aisle open.
export const median = {
  x: 103, z: -12.6, angle: Math.atan(-0.13),
  along: 10, across: 3.24, length: 4.65, width: 1.12, lamp: 5.4, height: 1.2,
}
export const beds: Item[] = []
const c = Math.cos(median.angle), s = Math.sin(median.angle)
for (const end of [-1, 1]) for (const side of [-1, 1]) {
  const place = (u: number, v: number) => {
    const a = end * (median.along + u), b = side * (median.across + v)
    return { x: median.x + c * a - s * b, z: median.z + s * a + c * b }
  }
  // Step down from the evergreen back to two drifts of copper leaves
  // on the walk side. Keep a lower, lighter tip at each end of the oval.
  for (let i = -3; i <= 3; i++) {
    const t = i / 3
    const scale = 1.35 - 0.43 * t * t + 0.09 * Math.cos(i * 4 + end * side)
    const r = 0.48 * scale
    // Keep three woody crowns per bed. Fill the gaps with upright sprays
    // of the border foliage, using the same instance batch as the front.
    const woody = i % 2 === 0
    beds.push({
      name: woody ? 'Shrub' : 'Groundcover',
      ...place(i * 1.05, 0.27 - 0.19 * t * t + 0.08 * Math.sin(i * 2)),
      angle: i * 2.4 + end + side, rx: r, rz: r, scale, heightScale: woody ? 1 : 0.88,
      tint: woody ? [0.42, 0.78, 1.26] : [0.65, 0.9, 0.86],
    })
  }
  for (let i = -6; i <= 6; i++) {
    const t = i / 6, k = Math.abs(i)
    const scale = 1.07 - 0.24 * t * t + 0.075 * Math.sin(i * 2.4 + end * side)
    const r = 0.43 * scale
    beds.push({
      name: 'Groundcover', ...place(i * 0.64, -0.51 + 0.46 * t * t + 0.05 * Math.cos(i * 2)),
      angle: i * 2.4 - end + side, rx: r, rz: r, scale, heightScale: 0.65,
      tint: k >= 2 && k <= 4 ? [2.18, 0.1, 2.2] : [1.37, 1.03, 0.65],
    })
  }
  beds.push({ name: 'Lamp_Lawn', ...place(median.lamp, 0), rx: 0.131, rz: 0.131, angle: 0 })
}
