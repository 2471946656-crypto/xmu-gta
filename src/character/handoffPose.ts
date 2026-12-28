import type { SharedGrip } from '../scene/handoff'

function smooth(x: number) {
  const u = Math.max(0, Math.min(1, x))
  return u * u * (3 - 2 * u)
}

/**
 * A short step with the unloaded foot precedes the reach. The giver unloads
 * while the receiver settles forward. Only the solver owns the hands.
 * All offsets are local to the skeleton and reset with the animation clock.
 */
export function handoffPose(volunteer: boolean) {
  const pose = { plant: 0, lift: 0, forward: 0, balance: 0, watch: 0, weight: 0, loosen: 0 }
  let progress = 0
  return (hands: SharedGrip | undefined, dt: number, reset: boolean) => {
    const phase = hands?.phase
    const reaching = phase === 'present' || phase === 'share' || phase === 'release'
    const sending = hands?.returning === volunteer
    if (reset) {
      progress = 0
      pose.forward = pose.watch = pose.weight = 0
      pose.loosen = Number(!!hands)
    }
    pose.loosen = Math.max(0, Math.min(1, pose.loosen + (hands ? 7 : -7) * dt))
    progress = Math.max(0, Math.min(1, progress + dt * (reaching ? 3.8 : -3.4)))
    // Complete the lift before extending the foot, then plant before loading it.
    pose.plant = smooth((progress - .16) / .68)
    pose.lift = Math.sin(Math.PI * progress) ** 2
    const lead = smooth((progress - .53) / .47)
    const carrying = sending ? phase === 'present' || phase === 'share' :
      phase === 'share' || phase === 'release' || phase === 'withdraw'
    const load = phase === 'share' ? (sending ? .62 : .38) : Number(carrying)
    const approach = 1 - Math.exp(-dt * 13)
    pose.weight += (load - pose.weight) * approach
    pose.watch += (Number(phase === 'present' || phase === 'share') - pose.watch) * approach
    pose.forward += (lead * (sending && phase === 'release' ? .2 : 1) - pose.forward) * approach
    pose.balance = pose.forward * (.5 + .5 * pose.weight)
    return pose
  }
}
