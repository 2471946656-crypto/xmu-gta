/** Xiang'an on foot. Heading zero faces -Z, a right turn increases heading.
 * All rates are per second. Keep velocity out of the saved game. */
type Root = { x: number, z: number, heading: number, yaw: number }
type Intent = { forward: number, side: number, running: boolean, loaded: boolean, yawRate?: number }
type Blocked = (x: number, z: number, fromX: number, fromZ: number) => boolean
type Response = { push: number, brake: number, pivot: number, steer: number }

const free: Response = { push: 11.6, brake: 13.8, pivot: 11, steer: 5.2 }
// The suitcase rolls at up to 5 m/s and its grip follows turns at 9 rad/s.
const towing: Response = { push: 9.8, brake: 12, pivot: 8.6, steer: 3.8 }
const walk = 1.72, run = 4.55
const { atan2, sin, cos, hypot, min, max, abs, sign, PI } = Math

export function walkController(unloaded = free, loaded = towing) {
  let vx = 0, vz = 0, turning = 0
  function reset() {
    vx = vz = turning = 0
  }

  // Simulate on a copy. The caller commits the root once, after all collision
  // tests, and uses actual distance for the gait, luggage pause and sound.
  function step(root: Root, intent: Intent, dt: number, blocked: Blocked) {
    let { x, z, heading } = root
    if (!(dt > 0 && dt <= .25)) {
      reset()
      return { x, z, heading, speed: 0 }
    }
    const { forward, side, running } = intent
    const { push, brake, pivot, steer } = intent.loaded ? loaded : unloaded
    const finalHeading = root.yaw + atan2(side, forward)
    const moving = forward !== 0 || side !== 0
    const pace = moving ? running ? run : walk : 0
    const n = Math.ceil(dt * 120), h = dt / n
    if (!moving) turning = 0
    for (let i = 0; i < n; i++) {
      // Reconstruct a held camera turn at each substep. Mouse deltas and
      // discrete look-back inputs are already part of the frame's yaw.
      const target = finalHeading - (intent.yawRate ?? 0) * (n - i - 1) * h
      const dx = sin(target), dz = -cos(target)
      const speed = hypot(vx, vz)
      let aim = pace
      if (moving) {
        let error = atan2(sin(target - heading), cos(target - heading))
        // Choose the same pivot through the +/- pi seam on noisy reversals.
        if (abs(error) > PI - .07 && error * turning < 0) error += turning * 2 * PI
        if (abs(error) > .07) turning = sign(error)
        const limit = h * (pivot + (steer - pivot) * speed / run)
        const turn = max(-limit, min(limit, error))
        heading += turn
        // Start moving on the first step. Hold back full acceleration until
        // the torso has turned enough to avoid sprinting backwards.
        aim *= .12 + .88 * max(0, cos(error - turn))
      }

      const tx = dx * aim, tz = dz * aim
      const ax = tx - vx, az = tz - vz, gap = hypot(ax, az)
      const rate = vx * ax + vz * az < 0 ? brake : push
      const ramp = min(h, gap / rate)
      const k = gap > rate * h ? rate * h / gap : 1
      // Integrate the ramp, then cruise for any remaining fraction of h.
      const nx = k === 1 ? tx : vx + ax * k, nz = k === 1 ? tz : vz + az * k
      const X = x + nx * h + (vx - nx) * ramp * .5
      const Z = z + nz * h + (vz - nz) * ramp * .5
      // A blocked axis loses its momentum immediately. Keep tangential travel
      // and compare each test to its own start so actors can exit a car overlap.
      if (X !== x && blocked(X, z, x, z)) vx = 0
      else { x = X; vx = nx }
      if (Z !== z && blocked(x, Z, x, z)) vz = 0
      else { z = Z; vz = nz }
    }
    return { x, z, heading, speed: hypot(x - root.x, z - root.z) / dt }
  }
  return { step, reset }
}
