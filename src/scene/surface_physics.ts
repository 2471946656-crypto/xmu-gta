import profile from './bump.json' with { type: 'json' }

// Front is -Z at heading 0. Width spans the road, depth is along travel.
export type Bump = { x: number; z: number; heading: number; width: number }
export const slabPitch = 3.58 / 6
export const moduleWidth = profile.width
const half = profile.depth / 2
const radius = (half ** 2 + profile.height ** 2) / (2 * profile.height)
const strips = new Set<Bump>()

export function registerSpeedBump(b: Bump) {
  const { x, z, heading, width } = b
  if (![x, z, heading, width].every(Number.isFinite) || width <= 0)
    throw RangeError('Invalid speed bump')
  const record = { x, z, heading, width }
  strips.add(record)
  return () => strips.delete(record)
}

// The centre of a rolling tyre traces a concentric arc. A zero radius
// queries the actual surface, e.g. for checking the mesh with a ray.
export function bumpHeight(x: number, z: number, tyre = 0) {
  const r = radius + tyre
  let y = 0
  for (const strip of strips) {
    const dx = x - strip.x,
      dz = z - strip.z,
      c = Math.cos(strip.heading),
      s = Math.sin(strip.heading)
    if (Math.abs(dx * c + dz * s) > strip.width / 2) continue
    const along = dz * c - dx * s
    if (along * along < profile.height * (2 * r - profile.height))
      y = Math.max(y, Math.sqrt(r ** 2 - along ** 2) - (r - profile.height))
  }
  return y
}

export function onSlabs(x: number, z: number) {
  // Exclude the .38 m gutters beyond the granite, sidewalks and gate asphalt.
  return z >= -360 && z <= -2 && Math.abs(x) < 5.8
}

export function slabRipple(x: number, z: number, speed: number) {
  if (!onSlabs(x, z)) return 0
  const amplitude = 0.0024 * Math.min(1, Math.abs(speed) / 6)
  return -amplitude * Math.cos((2 * Math.PI * z) / slabPitch)
}

// Keep a short, damped response per axle. Compare consecutive contact positions
// so one long frame can cross a seam or an entire crest without silencing it.
export function wheel(tyre = 0.338) {
  let previousX = NaN,
    previousZ = NaN,
    response = 0
  return (x: number, z: number, speed: number, dt: number) => {
    const travel = Math.hypot(x - previousX, z - previousZ)
    const continuous = travel > 0 && travel <= Math.abs(speed) * dt + 0.035
    const bump = bumpHeight(x, z, tyre)
    const strength = Math.min(1, Math.abs(speed) / 7.6)
    let hit = 0
    if (continuous) {
      for (const strip of strips) {
        const c = Math.cos(strip.heading),
          s = Math.sin(strip.heading)
        const from = (previousZ - strip.z) * c - (previousX - strip.x) * s
        const to = (z - strip.z) * c - (x - strip.x) * s
        if (from === 0 || from * to > 0) continue
        const t = from / (from - to)
        const across =
          (previousX + (x - previousX) * t - strip.x) * c +
          (previousZ + (z - previousZ) * t - strip.z) * s
        if (Math.abs(across) <= strip.width / 2) hit = strength
      }
    }
    const seam =
      continuous &&
      onSlabs(x, z) &&
      onSlabs(previousX, previousZ) &&
      Math.floor(z / slabPitch) !== Math.floor(previousZ / slabPitch)
    response = continuous ? response * Math.exp(-dt * 22) + hit * 0.003 : 0
    previousX = x
    previousZ = z
    const ripple = slabRipple(x, z, speed)
    return { lift: (bump > 0 ? bump : ripple) + response, hit, seam: seam ? strength : 0 }
  }
}

// Pitch rotates the axle centres about the ground-level origin. Reproject
// along the travel axis before sampling the two contact events once each.
export function axleOffsets(halfBase: number, hub: number, height: (offset: number) => number) {
  let front = halfBase, rear = -halfBase, drop = 0
  for (let i = 0; i < 5; i++) {
    const sin = Math.max(-1, Math.min(1, (height(front) - height(rear)) / (2 * halfBase)))
    const cos = Math.sqrt(1 - sin * sin)
    const next = halfBase * cos - hub * sin
    const change = Math.abs(next - front)
    front = next
    rear = -halfBase * cos - hub * sin
    drop = hub * (1 - cos)
    if (change < 1e-6) break
  }
  return { front, rear, drop }
}
