import type { Matrix4 } from 'three'

const { abs, atan2, cos, sin, min, max } = Math
const wrap = (a: number) => atan2(sin(a), cos(a))
const limit = (n: number, cap: number) => min(cap, max(-cap,n))
const blend = (a: number) => {
  const t = max(0,min(1,a))
  return t*t*(3-2*t)
}

function sole() {
  return { x: 0, z: 0, yaw: 0, pivot: 0, active: false, planted: false }
}

/** The neutral contact under the ankle, before the heel-to-toe rocker.
 * Keep it in the previous root frame so floating origins and stage previews
 * use the same solver. X and Z have different scales in the shared rigs. */
export function footPlant(width: number, height: number) {
  const left = sole(), right = sole()
  let x = 0, z = 0, heading = 0, dx = 0, dz = 0, turn = 0, valid = false
  let lag = 0, boost = 0, warm = false, elapsed = 0, travel = 0

  function advance(matrix: Matrix4, dt: number, reset: boolean, speed: number, stride: number) {
    travel = stride
    elapsed = dt
    const e = matrix.elements
    const a = atan2(e[8],e[10]), u = e[12]-x, v = e[14]-z
    const distance = Math.hypot(u,v)
    turn = wrap(a-heading)
    heading = a
    x = e[12]
    z = e[14]
    warm = valid && !reset && dt > 0 && dt < .09 && distance < .45
    valid = !reset
    if (!warm) {
      left.active = right.active = left.planted = right.planted = false
      lag = boost = turn = 0
    }
    // In a stationary model viewer the backdrop advances under the actor.
    dx = cos(a)*u-sin(a)*v
    dz = distance < 1e-7 ? dt*speed*height : sin(a)*u+cos(a)*v
    // The hips follow a sharp change of bearing later than the chest.
    lag = limit((lag-turn)*Math.exp(-dt*6.5),1.34)*travel
    boost = max(boost-dt,abs(turn)>12*dt ? .105 : 0)
    return lag
  }
  function strained(foot: ReturnType<typeof sole>, side: number) {
    return foot.planted && foot.active &&
      Math.hypot(foot.x - .085*side*cos(lag),foot.z + .085*side*sin(lag)) > .396
  }

  function rate(cadence: number) {
    if (strained(left,1) || strained(right,-1)) boost = max(boost,.04)
    if (!boost || !cadence) return cadence
    // A short recovery step prevents an old contact pulling the pelvis
    // below reach while the root keeps travelling in the new direction.
    return max(cadence,4.1*travel)
  }

  function solve(side: number, x: number, z: number, stance: boolean, q: number, pitch: number) {
    const foot = side > 0 ? left : right
    const toe = side*.087
    const homeX = x, homeZ = z
    // Reach a little wider and closer on the new heading.
    z *= 1 - .27*min(1,abs(lag))
    x += side*.055*min(1,abs(lag)*1.5)
    let yaw = toe
    if (warm && (foot.active || abs(turn) > 1e-6 || abs(lag) > 1e-4)) {
      // Map the last contact back from world space into this frame.
      const c = cos(turn), s = sin(turn)
      const px = (c*width*foot.x - s*height*foot.z-dx)/width
      const pz = (s*width*foot.x + c*height*foot.z-dz)/height
      const facing = wrap(foot.yaw-turn-toe)
      if (stance && foot.planted) {
        // Once the toe reaches its comfortable twist relative to the hips,
        // pivot on the loaded part of the shoe instead of rotating about the ankle.
        yaw += lag+limit(wrap(facing-lag),1.16)
        x = px + foot.pivot*(sin(toe+facing)-sin(yaw))
        z = pz + foot.pivot*(cos(toe+facing)-cos(yaw))
        foot.active = true
      } else if (!stance) {
        // Carry the correction off the floor, then recover the next stride.
        const k = blend(q*2.1)
        const sx = cos(lag)*x+sin(lag)*z, sz = cos(lag)*z-sin(lag)*x
        const d = Math.hypot(sx-px,sz-pz)
        const w = min(k,9*elapsed/max(1e-6,d))
        x = px + (sx-px)*w
        z = pz + (sz-pz)*w
        yaw += facing + limit(wrap(lag-facing)*k,elapsed*19)
        foot.active = w<1 || abs(lag)>1e-4
      } else {
        const d = Math.hypot(x-px,z-pz)
        const w = min(1,9*elapsed/max(1e-6,d))
        x = px + (x-px)*w
        z = pz + (z-pz)*w
        yaw += facing+limit(wrap(lag-facing),elapsed*19)
        foot.active = w<1 || abs(lag)>1e-4
      }
    }
    // Let the legs settle with the existing gait envelope during a stop.
    if (travel < 1) {
      x = homeX+(x-homeX)*travel
      z = homeZ+(z-homeZ)*travel
      yaw = toe+wrap(yaw-toe)*travel
    }
    foot.pivot = pitch<-.03 ? -.074 : pitch<0 ? -.017 : pitch<.04 ? .143 :
      pitch<.15 ? .168 : .189
    foot.planted = stance
    foot.x = x
    foot.z = z
    foot.yaw = yaw
    return foot
  }
  return { advance, rate, solve }
}
