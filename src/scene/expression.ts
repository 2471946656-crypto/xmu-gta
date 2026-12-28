import type { Bone } from 'three'
import type { MotionInput } from './bodyMotion'

const limit = (n: number, peak: number) => Math.max(-peak, Math.min(peak, n))

/** Small eye movements between fixations. Each eye pivots at the centre of
 * its own shell. Corners, cheeks and brows deform the existing face mesh. */
export function expression(bones: Record<string, Bone>) {
  if (!bones.EyeL || !bones.EyeR) return
  const sides = ['L', 'R'].map((side, i) => {
    const lip = bones['Smile' + side], brow = bones['Brow' + side]
    return { eye: bones['Eye' + side], lip, brow, home: lip.position.clone(),
      rest: brow.position.clone(), sign: i ? -1 : 1 }
  })
  let yaw = 0, pitch = 0, smile = 0, lift = 0
  return (t: number, dt: number, head: number, greet: number, effort: number,
          motion: MotionInput | undefined, reset: boolean, watch = 0) => {
    const focus = motion?.gaze ?? 0
    const seeking = Math.min(1, Math.abs(focus)*4 + greet)
    const glance = .062*Math.sin(Math.floor(t*1.33)*7.9) + .013*Math.cos(t*4.1)
    const look = limit(focus + .21*watch - head + glance*(1-seeking), .21)
    const down = .028 + .18*watch + .051*effort - .024*greet + .018*Math.sin(Math.floor(t*.91)*5.2)
    // The eyes lead the head. A brow raise anticipates the full smile.
    const quick = reset ? 1 : 1-Math.exp(-32*dt)
    yaw += (look-yaw)*quick
    pitch += (down-pitch)*quick
    lift += (greet-lift)*(reset ? 1 : 1-Math.exp(-14*dt))
    smile += (greet-smile)*(reset ? 1 : 1-Math.exp(-5*dt))
    for (const { eye, lip, home, brow, rest, sign } of sides) {
      eye.rotation.set(pitch, yaw-sign*(.004+.009*seeking), 0, 'YXZ')
      lip.position.copy(home)
      lip.position.x += sign*.0029*smile
      lip.position.y += (.0036+.00032*sign)*smile-.0007*effort
      lip.position.z -= .0013*smile
      brow.position.copy(rest)
      brow.position.y += (.0015+.00041*sign)*lift+.0022*Math.max(0,lift-smile)-.0013*effort
    }
  }
}
