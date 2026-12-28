// Arc-length parameterisation in metres. The track runs around the actual
// 84.39 m straights. On Jingxian rotate it 90° so the +X lane travels west.
export function circuit(x: number, z: number, straight: number, r: number, street = false) {
  const arc = Math.PI * r,
    half = straight + arc,
    length = 2 * half
  function at(distance: number) {
    const d = ((distance % length) + length) % length
    const sign = d < half ? 1 : -1,
      u = d < half ? d : d - half
    const angle = Math.max(0, u - straight) / r
    const along = sign * (Math.min(straight, u) - straight / 2 + r * Math.sin(angle))
    const side = sign * r * Math.cos(angle)
    const yaw = (street ? Math.PI : Math.PI / 2) + angle + (sign < 0 ? Math.PI : 0)
    return {
      x: x + (street ? side : along),
      z: z + (street ? -along : side),
      yaw,
      curve: u > straight ? 1 / r : 0,
    }
  }
  return { length, at }
}

export const lanes = [circuit(8.73, -156, 298, 0.77, true), circuit(-10.12, -156, 298, 0.8, true)]
export const road = circuit(0, -158, 272, 4.94, true)
export const track = (lane: number) => circuit(138, -112, 84.39, 36.5 + 1.22 * (lane + 0.5))
export type Path = ReturnType<typeof circuit>
type Point = { x: number; z: number }
export type RoadUser = { position: Point }
export type TrafficCar = RoadUser & { userData: { speed?: number } }
export type BusBox = { x: number; z: number; fx: number; fz: number; halfLen: number; halfWid: number }

// Keep the same forward order even across the origin of the closed route.
export function gapAhead(path: Path, from: number, to: number) {
  return (to - from + path.length) % path.length
}

export function commuter(i: number, count: number) {
  const distance = ((i + 0.35) * road.length) / count
  const position = road.at(distance)
  return { position, distance, speed: 0, rolled: 0, bike: i % 3 === 2, braking: false }
}
export type Commuter = ReturnType<typeof commuter>

export function footprint(point: Point, vehicle: Commuter) {
  const { x, z, yaw } = vehicle.position
  const dx = point.x - x,
    dz = point.z - z
  const lateral = dx * Math.cos(yaw) - dz * Math.sin(yaw)
  const along = dx * Math.sin(yaw) + dz * Math.cos(yaw)
  return Math.hypot(lateral, Math.max(0, Math.abs(along) - 0.59))
}

// The rider checks the future curve, not just a line through the front wheel.
// Commit only after all users have been checked. A stopped bike can always
// leave once the crossing clears, including at a bend or the route seam.
export function advanceRiders(
  riders: Commuter[],
  dt: number,
  users: RoadUser[],
  cars: TrafficCar[],
  wet: boolean,
  buses: BusBox[] = [],
) {
  for (const [i, v] of riders.entries()) {
    const ahead = gapAhead(road, v.distance, riders[(i + 1) % riders.length].distance)
    let limit = v.bike ? 3.6 : 4.65 + (i % 4) * 0.21
    if (wet) limit *= 0.8
    let room = ahead - 2.62
    const { x, z } = v.position
    for (let k = 0; k <= 18; k++) {
      const span = k * 0.42
      const p = road.at(v.distance + span)
      if (p.curve) limit = Math.min(limit, 2.35 + span * 0.62)
      if (
        users.some(
          ({ position: q }) =>
            Math.abs(q.z - z) < 10 &&
            Math.abs(q.x - x) < 10 &&
            (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 1.08 ** 2,
        )
      ) {
        room = Math.min(room, span - 1.19)
        break
      }
      // Yield outside the car lanes until an approaching car has passed.
      if (
        cars.some(({ position: q, userData }, lane) => {
          if (Math.abs(p.x - q.x) > 1.55) return false
          const gap = (p.z - q.z) * (lane ? 1 : -1)
          return gap > -2.94 && gap < 3.1 + (userData.speed || 0) * 0.94
        })
      ) {
        room = Math.min(room, span - 1.1)
        break
      }
      // Never ride into or through a stopped/moving campus bus body.
      if (
        buses.some((b) => {
          const dx = p.x - b.x
          const dz = p.z - b.z
          const localX = dx * b.fx + dz * b.fz
          const localZ = -dx * b.fz + dz * b.fx
          return Math.abs(localX) < b.halfLen + 0.65 && Math.abs(localZ) < b.halfWid + 0.55
        })
      ) {
        room = Math.min(room, Math.max(0, span - 1.2))
        break
      }
    }
    const target = Math.min(limit, Math.sqrt(Math.max(0, 2 * 4.2 * room)))
    v.braking = target < v.speed - 0.05 || target === 0
    v.speed = Math.max(v.speed - 5 * dt, Math.min(target, v.speed + 1.8 * dt))
    const travel = Math.max(0, Math.min(v.speed * dt, room))
    if (travel === 0) v.speed = 0
    v.rolled += travel
    v.distance = (v.distance + travel) % road.length
    v.position = road.at(v.distance)
  }
}

// Radius 12 cm, free flight between successive impacts on the court.
export function dribbleHeight(seconds: number, period: number) {
  const t = seconds % period
  return 0.12 + 4.905 * t * (period - t)
}
