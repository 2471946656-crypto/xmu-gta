import profile from './bump.json' with { type: 'json' }

// Front is -Z at heading 0. Width spans the road, depth is along travel.
export type Bump = { x: number; z: number; heading: number; width: number }
export const slabPitch = 3.58 / 6
export const moduleWidth = profile.width
const half = profile.depth / 2
const radius = (half ** 2 + profile.height ** 2) / (2 * profile.height)
// Round trips between world and module coordinates can place a shared edge
// just outside both neighbours. Use the same tolerance for lift and impacts.
const edgeTolerance = 1e-9
const strips = new Set<Bump & { c: number; s: number }>()

export function registerSpeedBump(b: Bump) {
  const { x, z, heading, width } = b
  if (![x, z, heading, width].every(Number.isFinite) || width <= 0)
    throw RangeError('Invalid speed bump')
  const record = { x, z, heading, width: width + 2 * edgeTolerance, c: Math.cos(heading), s: Math.sin(heading) }
  strips.add(record)
  return () => strips.delete(record)
}

// At distance q along the wheel plane the tread must clear the arch.
// Clip that line to the finite module first, including its end caps.
function obliqueLift(across: number, along: number, width: number, tyre: number, turn: number) {
  const s = Math.sin(turn), c = Math.cos(turn)
  const a = (-width / 2 - across) / s, b = (width / 2 - across) / s
  let lo = Math.max(-tyre, Math.min(a, b)), hi = Math.min(tyre, Math.max(a, b))
  if (Math.abs(c) > 1e-12) {
    const start = (along - half) / c, end = (along + half) / c
    lo = Math.max(lo, Math.min(start, end))
    hi = Math.min(hi, Math.max(start, end))
  } else {
    // Parallel to the crest: use the nearest point of the flat end cap.
    if (Math.abs(along) >= half || lo > hi) return 0
    const q = Math.max(lo, Math.min(0, hi))
    return Math.sqrt(radius * radius - along * along) + Math.sqrt(tyre * tyre - q * q)
      - radius - tyre + profile.height
  }
  if (lo > hi) return 0
  // Both circular sections are concave. Bisect their combined slope
  // until the remaining contact interval is less than a micrometre.
  for (let i = 0; i < 20; i++) {
    const q = (lo + hi) / 2, d = along - q * c
    if (c * d * Math.sqrt(tyre * tyre - q * q) > q * Math.sqrt(radius * radius - d * d)) lo = q
    else hi = q
  }
  const q = (lo + hi) / 2, d = along - q * c
  return Math.sqrt(radius * radius - d * d) + Math.sqrt(tyre * tyre - q * q)
    - radius - tyre + profile.height
}

// Zero radius queries the actual surface. By default the tyre rolls
// perpendicular to the arch. A steering angle also handles side approaches.
export function bumpHeight(x: number, z: number, tyre = 0, heading?: number) {
  const r = radius + tyre
  let y = 0
  for (const strip of strips) {
    const { c, s } = strip
    const dx = x - strip.x, dz = z - strip.z
    const across = dx * c + dz * s, along = dz * c - dx * s
    if (Math.abs(across) > strip.width / 2 + tyre || Math.abs(along) > half + tyre) continue
    const turn = heading === undefined ? 0 : heading - strip.heading
    if (tyre > 0 && Math.abs(Math.sin(turn)) > 1e-12)
      y = Math.max(y, obliqueLift(across, along, strip.width, tyre, turn))
    else if (Math.abs(across) <= strip.width / 2 && along * along < profile.height * (2 * r - profile.height))
      y = Math.max(y, Math.sqrt(r ** 2 - along ** 2) - (r - profile.height))
  }
  return y
}

type Street = {
  roadEdge: (side: number, z: number) => number
  junction: (side: number, z: number) => number
  sidewalk: number
}

export function onSlabs(x: number, z: number, street?: Street) {
  if (!(z >= -360 && z <= -2)) return false
  const distance = Math.abs(x)
  if (!street) return distance < 5.8
  // Match the half-metre strips in streets.ts, including the .38 m
  // drainage channel between the flared lane and each paved side road.
  const side = Math.sign(x), start = Math.floor(z * 2) / 2
  const a = street.roadEdge(side, start), b = street.roadEdge(side, start + 0.5)
  const edge = a + (b - a) * ((z - start) * 2)
  return distance < edge - 0.38 ||
    (distance >= edge && distance < street.sidewalk && street.junction(side, start + 0.25) <= 0)
}

export function slabRipple(x: number, z: number, speed: number, street?: Street) {
  if (!onSlabs(x, z, street)) return 0
  const amplitude = 0.0024 * Math.min(1, Math.abs(speed) / 6)
  return -amplitude * Math.cos((2 * Math.PI * z) / slabPitch)
}

// Keep a short, damped response per axle. Compare consecutive contact positions
// so one long frame can cross a seam or an entire crest without silencing it.
export function wheel(tyre = 0.338, street?: Street) {
  let previousX = NaN,
    previousZ = NaN,
    response = 0
  return (x: number, z: number, speed: number, dt: number, heading?: number) => {
    const travel = Math.hypot(x - previousX, z - previousZ)
    const continuous = travel > 0 && travel <= Math.abs(speed) * dt + 0.035
    const bump = bumpHeight(x, z, tyre, heading)
    const strength = Math.min(1, Math.abs(speed) / 7.6)
    let hit = 0
    if (continuous) {
      for (const strip of strips) {
        const { c, s } = strip
        const from = (previousZ - strip.z) * c - (previousX - strip.x) * s
        const to = (z - strip.z) * c - (x - strip.x) * s
        const arrived = Math.abs(to) <= edgeTolerance
        if (Math.abs(from) <= edgeTolerance || (!arrived && from * to > 0)) continue
        const t = arrived ? 1 : from / (from - to)
        const across =
          (previousX + (x - previousX) * t - strip.x) * c +
          (previousZ + (z - previousZ) * t - strip.z) * s
        if (Math.abs(across) <= strip.width / 2) hit = strength
      }
    }
    const seam =
      continuous &&
      onSlabs(x, z, street) &&
      onSlabs(previousX, previousZ, street) &&
      Math.floor(z / slabPitch) !== Math.floor(previousZ / slabPitch)
    response = continuous ? response * Math.exp(-dt * 22) + hit * 0.003 : 0
    previousX = x
    previousZ = z
    const ripple = slabRipple(x, z, speed, street)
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
