import { Euler, Quaternion, type Vector3 } from 'three'

/** Input in root space. Angles are in radians, distances in metres.
 * ground(x,z) returns the height relative to the floor under the root. */
export type MotionInput = {
  turn: number
  air: number
  vertical: number
  gaze: number
  railYaw?: number
  ground?: (x: number, z: number) => number
  reset?: boolean
  fall?: number
}

const clamp = (x: number, limit = 1) => Math.min(limit, Math.max(-limit, x))
const smooth = (x: number) => {
  const k = Math.max(0, clamp(x))
  return k * k * (3 - 2 * k)
}

/** One state per actor. The physics root and camera never inherit these offsets. */
export function bodyMotion() {
  let lastSpeed = 0, falling = 0, airborne = false, impact = 0, since = 0
  const state = { thrust: 0, bank: 0, gaze: 0, flight: 0, lead: 1, ascent: 0, landing: 0 }
  return function update(input: MotionInput | undefined, dt: number, speed: number, phase: number, reset: boolean) {
    const air = input?.air ?? 0, vertical = input?.vertical ?? 0
    const gaze = clamp(input?.gaze ?? 0, 1.05)
    const bank = clamp((input?.turn ?? 0) * speed / 5)
    if (reset || !input) {
      state.gaze = gaze
      state.bank = bank
      state.thrust = impact = falling = 0
      airborne = false
    } else if (dt > 0) {
      // Filter a sudden change of target or travel direction in the torso.
      // Limit head speed independently so a passer-by can't flip the neck.
      const k = 1 - Math.exp(-11 * dt)
      state.gaze += clamp((gaze - state.gaze) * k, 3.7 * dt)
      state.bank += (bank - state.bank) * k
      state.thrust += (clamp((speed - lastSpeed) / (10 * dt)) - state.thrust) * k
    }
    lastSpeed = speed
    const offGround = air > .003 || vertical > .1
    if (offGround) {
      if (!airborne) state.lead = Math.cos(phase * Math.PI * 2) >= 0 ? 1 : -1
      impact = 0
      falling = Math.max(0, -vertical)
    } else if (airborne) {
      impact = smooth((falling - .4) / 3.3)
      since = 0
    }
    airborne = offGround
    // The impulse comes from the downward speed just before the root stops.
    // Compression peaks in 90 ms, followed by a short extension and release.
    since += dt
    state.landing = impact * (smooth(since / .09) * (1 - smooth((since - .09) / .19)) -
      .12 * smooth((since - .28) / .06) * (1 - smooth((since - .34) / .11)))
    state.flight = smooth(air / .48)
    state.ascent = clamp(vertical / 4)
    return state
  }
}

const euler = new Euler(), slope = new Quaternion()

/** Fit the heel, toe and two sides of the shoe to a local plane. On abrupt
 * changes of grade, limit rotation and keep the high edge clear. */
export function fitFoot(ground: NonNullable<MotionInput['ground']>, ankle: Vector3, foot: Quaternion,
                        waist: number, scale: number, yaw: number, sole: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw)
  const x = ankle.x * waist, z = ankle.z * scale
  const heel = ground(x - .074*s*waist, z - .074*c*scale) / scale
  const toe = ground(x + .19*s*waist, z + .19*c*scale) / scale
  const left = ground(x + .05*c*waist, z - .05*s*scale) / scale
  const right = ground(x - .05*c*waist, z + .05*s*scale) / scale
  if (!Number.isFinite(heel + toe + left + right)) return
  const along = clamp((toe - heel) / .264, .32)
  const across = clamp((left - right) / .10, .24)
  const height = Math.max(heel + .074*along, toe - .19*along, left - .05*across, right + .05*across)
  const length = Math.sqrt(1 + along*along + across*across)
  ankle.y += clamp(height, .19) + sole * (length - 1)
  // Rotate the sole's +Y normal onto (-across,1,-along), then apply its
  // authored heel strike / toe roll in that inclined frame.
  slope.setFromEuler(euler.set(-Math.atan(along), yaw, Math.asin(across / length), 'YXZ'))
  foot.premultiply(slope)
}
