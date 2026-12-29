// Local landscape detailing, not new building or survey footprints.
// Reuse the kit's actual base dimensions for both placement and walking.
type Item = {
  name: 'Bench_Stone' | 'TreePit' | 'Lamp_Lawn' | 'Shrub'
  x: number
  z: number
  rx: number
  rz: number
  angle: number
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
  if (!shore && (x < 130 - radius || x > 164 + radius || z < -38 - radius || z > 1 + radius)) return false
  return (shore ? lakeside : forecourt).some((p) => {
    const dx = Math.max(0, Math.abs(x - p.x) - p.rx)
    const dz = Math.max(0, Math.abs(z - p.z) - p.rz)
    return dx * dx + dz * dz <= radius * radius
  })
}
