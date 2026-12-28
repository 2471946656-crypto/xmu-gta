/** Procedural fall-and-get-up recovery state machine for Xiang'an on foot.
 * Zero DOM/Three imports so unit tests can assert every phase and edge case. */

export const FALL_DURATION = 2.4
export const FALL_UNLOCK = 2.15
export const FALL_LANDING_SPEED = 5.0

const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const smooth = (x: number) => {
  const t = clamp(x)
  return t * t * (3 - 2 * t)
}
const seg = (t: number, a: number, b: number) => smooth((t - a) / (b - a))

export type FallPose = {
  /** 0 = normal rig pose, 1 = full fall/get-up override. */
  weight: number
  /** Pelvis position in rig space (+Z forward, +Y up). */
  pelvisY: number
  pelvisZ: number
  /** World-ish Euler pitch/roll around rig root (+X pitches forward prone). */
  pelvisPitch: number
  pelvisRoll: number
  chestPitch: number
  chestYaw: number
  headPitch: number
  headYaw: number
  /** Left (+1) and right (-1) ankle world positions in rig space. */
  leftAnkle: [number, number, number]
  rightAnkle: [number, number, number]
  /** Foot pitches (+X toes down / trailing behind). */
  leftFootPitch: number
  rightFootPitch: number
  /** Left (+1) and right (-1) wrist targets in rig space. */
  leftWrist: [number, number, number]
  rightWrist: [number, number, number]
  leftPalmPitch: number
  rightPalmPitch: number
}

export function sampleFallPose(progress: number): FallPose {
  const t = clamp(progress, 0, 1) * FALL_DURATION
  // Blend in rapidly on impact, blend back seamlessly during the final stand-up.
  const weight = seg(t, 0.0, 0.16) * (1 - seg(t, 1.98, FALL_DURATION))

  // Phase curves:
  //   down:  0.00 -> 0.42 s (stumble & catch ground)
  //   hold:  0.42 -> 0.86 s (sprawled catching breath)
  //   plant: 0.86 -> 1.30 s (bring right foot forward first)
  //   kneel: 0.94 -> 1.58 s (push up to one knee)
  //   rise:  1.60 -> 2.24 s (stand up & settle)
  const down = seg(t, 0.0, 0.42)
  const plant = seg(t, 0.86, 1.30)
  const push = seg(t, 0.94, 1.58)
  const rise = seg(t, 1.60, 2.24)
  const breathe = Math.sin(t * 7.5) * 0.012 * seg(t, 0.35, 0.55) * (1 - push)

  const pelvisY = mix(mix(mix(0.92, 0.25, down), 0.57, push), 0.92, rise) + breathe
  const pelvisZ = mix(mix(mix(0.0, -0.10, down), -0.02, push), 0.0, rise)
  const pelvisPitch = mix(mix(mix(0.0, 1.16, down), 0.46, push), 0.0, rise)
  const pelvisRoll = mix(mix(mix(0.0, 0.12, down), -0.05, push), 0.0, rise)

  const chestPitch = mix(mix(mix(0.06, 1.24, down), 0.34, push), 0.02, rise)
  const chestYaw = mix(mix(0.0, 0.14, down), -0.08, push) * (1 - rise)
  // Keep face clear of the pavement when prone, looking up ahead while rising.
  const headPitch = mix(mix(mix(0.0, 0.42, down), -0.10, push), 0.0, rise)
  const headYaw = mix(mix(0.0, 0.62, down), 0.12, push) * (1 - rise)

  // Ankles stay above the floor (y >= 0.09) and within 0.84 m leg reach.
  const rightAnkle: [number, number, number] = [
    -0.13,
    mix(mix(0.09, 0.11, down), 0.09, plant),
    mix(mix(mix(0.02, -0.76, down), 0.25, plant), 0.0, rise),
  ]
  const leftAnkle: [number, number, number] = [
    0.13,
    mix(mix(0.09, 0.12, down), 0.11, push),
    mix(mix(mix(0.02, -0.74, down), -0.44, push), 0.0, rise),
  ]
  const rightFootPitch = mix(mix(mix(0.0, 1.15, down), 0.02, plant), 0.0, rise)
  const leftFootPitch = mix(mix(mix(0.0, 1.15, down), 0.65, push), 0.0, rise)

  // Hands catch the ground beneath shoulders (palms down), then right hand braces
  // on the planted forward right knee while left hand pushes off the pavement.
  const rightWrist: [number, number, number] = [
    mix(mix(mix(-0.20, -0.27, down), -0.14, push), -0.20, rise),
    mix(mix(mix(0.85, 0.06, down), 0.48, push), 0.84, rise),
    mix(mix(mix(0.10, 0.54, down), 0.22, push), 0.05, rise),
  ]
  const leftWrist: [number, number, number] = [
    mix(mix(mix(0.20, 0.27, down), 0.25, push), 0.20, rise),
    mix(mix(mix(0.85, 0.06, down), 0.06, push), 0.84, rise),
    mix(mix(mix(0.10, 0.56, down), 0.28, push), 0.05, rise),
  ]
  const leftPalmPitch = mix(mix(-0.3, -1.52, down), -0.3, rise)
  const rightPalmPitch = mix(mix(mix(-0.3, -1.52, down), -1.18, push), -0.3, rise)

  return {
    weight,
    pelvisY,
    pelvisZ,
    pelvisPitch,
    pelvisRoll,
    chestPitch,
    chestYaw,
    headPitch,
    headYaw,
    leftAnkle,
    rightAnkle,
    leftFootPitch,
    rightFootPitch,
    leftWrist,
    rightWrist,
    leftPalmPitch,
    rightPalmPitch,
  }
}

export function createFallRecovery() {
  let active = false
  let elapsed = 0
  let grace = 0
  let slideVx = 0
  let slideVz = 0

  function reset() {
    active = false
    elapsed = 0
    grace = 0
    slideVx = slideVz = 0
  }

  function trigger(dirX = 0, dirZ = 0, speed = 2.6, force = false) {
    if (active || (!force && grace > 0)) return false
    const mag = Math.hypot(dirX, dirZ)
    const nx = mag > 1e-4 ? dirX / mag : 0
    const nz = mag > 1e-4 ? dirZ / mag : 0
    active = true
    elapsed = 0
    slideVx = nx * speed
    slideVz = nz * speed
    return true
  }

  function triggerLanding(fallingSpeed: number, dirX: number, dirZ: number) {
    if (fallingSpeed < FALL_LANDING_SPEED) return false
    return trigger(dirX, dirZ, Math.min(3.2, 1.8 + (fallingSpeed - FALL_LANDING_SPEED) * 0.45))
  }

  function step(dt: number) {
    if (grace > 0) grace = Math.max(0, grace - Math.max(0, dt))
    if (!active) {
      return { active: false, locked: false, progress: 0, dx: 0, dz: 0, recovering: grace > 0 }
    }
    const stepDt = clamp(dt, 0, 0.1)
    elapsed += stepDt
    // Decelerate the initial forward tumble over the first ~0.42 s.
    const damp = Math.exp(-5.8 * stepDt)
    const dx = slideVx * stepDt
    const dz = slideVz * stepDt
    slideVx *= damp
    slideVz *= damp
    if (elapsed >= FALL_DURATION) {
      active = false
      elapsed = 0
      grace = 2.0
      slideVx = slideVz = 0
      return { active: false, locked: false, progress: 0, dx, dz, recovering: true }
    }
    return {
      active: true,
      locked: elapsed < FALL_UNLOCK,
      progress: elapsed / FALL_DURATION,
      dx,
      dz,
      recovering: true,
    }
  }

  return {
    trigger,
    triggerLanding,
    step,
    reset,
    get active() { return active },
    get progress() { return active ? elapsed / FALL_DURATION : 0 },
    get grace() { return grace },
  }
}
