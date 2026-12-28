import type { Object3D } from 'three'

// Integrate damped rotations in small steps, including at 20 Hz. A loaded
// pack pivots at the shoulder seam. The lighter zip pull settles more slowly.
function hinge(frequency: number, damping: number, limit: number) {
  let angle = 0, rate = 0
  return (target: number, dt: number) => {
    if (dt <= 0) return angle = rate = 0
    const steps = Math.ceil(dt * 120), h = dt / steps
    const drive = Math.max(-limit, Math.min(limit, target))
    for (let i = 0; i < steps; i++) {
      rate += h * frequency * (frequency * (drive - angle) - damping * rate)
      angle += h * rate
    }
    return Math.max(-limit, Math.min(limit, angle))
  }
}

export function packMotion(root: Object3D) {
  const pack = root.getObjectByName('CampusB_Pack'), zip = root.getObjectByName('CampusB_Pull')
  const hips = root.getObjectByName('CampusB_Pelvis')
  if (!pack || !zip || !hips) return
  const roll = hinge(17, 1.32, .032), pitch = hinge(21, 1.16, .036)
  const swing = hinge(14, .53, .47)
  let last = -Infinity, previousX = 0, previousY = 0, previousSpeed = 0
  return (t: number, speed: number, turn: number, reset: boolean) => {
    const dt = reset || t < last || t - last > .2 ? 0 : t - last
    const { x, y } = hips.position
    const lateral = dt ? (x - previousX) / dt : 0
    const heave = dt ? (y - previousY) / dt : 0
    const acceleration = dt ? (speed - previousSpeed) / dt : 0
    const tilt = roll(-.05 * lateral - .009 * turn, dt)
    pack.rotation.set(pitch(.023 * heave + .002 * acceleration, dt), 0, tilt)
    zip.rotation.z = swing(-.67 * lateral - .14 * turn - tilt, dt)
    zip.rotation.x = .055 + .25 * Math.abs(zip.rotation.z)
    previousX = x
    previousY = y
    previousSpeed = speed
    last = t
  }
}
