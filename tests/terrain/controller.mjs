// Replay the same keys at several update rates. No timer, scene or GPU needed.
import assert from 'node:assert/strict'
import { walkController } from '../../src/character/controller.ts'

const clear = () => false
const start = () => ({ x: 0, z: 0, heading: 0, yaw: 0 })
const close = (a, b, tolerance=1e-8) => assert.ok(Math.abs(a-b) <= tolerance, a+' vs '+b)
const input = (forward, side=0, loaded=false) => ({ forward, side, loaded, running: true })

function trace(hz, loaded, controller=walkController()) {
  const dt = 1/hz
  const p = start()
  const checkpoints = []
  let firstTurn = 0, facing = 0, stopped = 0
  const segment = (forward, side=0) => {
    for (let i=0; i<hz; i++) {
      const before = { ...p }
      const step = controller.step(p, input(forward,side,loaded), dt, clear)
      assert.deepEqual(p,before)
      close(Math.hypot(step.x-p.x,step.z-p.z), step.speed*dt)
      assert.ok(step.speed <= 4.55 + 1e-8)
      assert.ok(Math.abs(step.heading-p.heading) <= dt*11 + 1e-8)
      if (forward===-1) {
        if (!i) firstTurn = step.heading
        if (step.heading===Math.PI && !facing) facing = (i+1)*dt
      }
      if (!forward && !side && !step.speed && !stopped) stopped = (i+1)*dt
      Object.assign(p, step)
      if ((i+1)%(hz/4)===0) checkpoints.push({...p})
    }
  }
  segment(1)
  const stride = -p.z
  segment(-1)
  const end = p.z
  segment(0)
  const stop = p.z-end
  assert.ok(firstTurn>0 && firstTurn < Math.PI*Math.min(1,16*dt))
  assert.ok(facing > .25 && facing <= .55)
  assert.ok(stopped > .25 && stopped <= .45)
  close(p.speed,0)
  segment(1,1)
  close(p.heading,Math.PI/4)
  close(p.speed,4.55)
  return { checkpoints, stride, stop, facing, firstTurn }
}

for (const loaded of [false,true]) {
  const ref = trace(60,loaded)
  for (const hz of [20,60,144]) {
    const run = trace(hz,loaded)
    close(run.stride,ref.stride)
    close(run.stop,ref.stop)
    for (const [i,key] of run.checkpoints.entries()) {
      const other = ref.checkpoints[i]
      close(key.x,other.x,.01)
      close(key.z,other.z,.01)
      close(key.heading,other.heading,.012)
    }
    console.log('on foot', hz, loaded?'towing':'free',
      '180°', run.facing.toFixed(3)+'s', 'stop', run.stop.toFixed(3)+'m')
  }
}
assert.ok(trace(60,true).stride < trace(60,false).stride)
assert.ok(trace(60,true).stop > trace(60,false).stop)

// Both rapid reversal inputs near the pi seam must choose the same turn.
for (const hz of [20,60,144]) {
  const c = walkController(), p = start()
  for (let i=0; i<8; i++) {
    p.yaw = i%2 ? -.012 : .012
    const next = c.step(p,input(-1),1/hz,clear)
    if (p.heading > -3) assert.ok(next.heading < p.heading)
    Object.assign(p,next)
  }
  c.reset()
  const pause = c.step(p,input(0),1/hz,clear)
  close(pause.speed,0)
  close(pause.heading,p.heading)
  p.yaw += Math.PI
  close(c.step(p,input(0),1/hz,clear).heading,p.heading) // looking back

  // A narrow obstacle between two 20 Hz samples must still block a sprint.
  const a = start()
  const wall = (x,z) => z < -1.6 && z > -1.68
  for (let i=0; i<hz; i++) Object.assign(a,c.step(a,input(1),1/hz,wall))
  assert.ok(a.z>=-1.6 && a.z < -1.56)
  close(a.speed,0)
  const limited = c.step(a,input(1),1/hz,clear)
  assert.ok(limited.speed > 0 && limited.speed < .31)
  c.reset()
  const b = start()
  for (let i=0; i<hz; i++) Object.assign(b,c.step(b,input(1,1),1/hz,wall))
  assert.ok(b.z>=-1.6 && b.x>2 && b.speed>2)
  close(c.step(b,input(1),2,wall).speed,0)
  close(c.step(b,input(0),1/hz,wall).speed,0)
}

// W + Shift + ArrowRight for one second. A whole-frame camera jump at
// 20 Hz used to move the endpoint some 12 cm from the 144 Hz result.
function arc(hz) {
  const p = start(), c = walkController()
  const intent = {...input(1,0,true),yawRate:1.85}
  for (let i=0; i<hz; i++) {
    p.yaw += intent.yawRate/hz
    Object.assign(p,c.step(p,intent,1/hz,clear))
  }
  close(p.heading,p.yaw)
  return p
}
const reference = arc(144)
for (const hz of [20,60]) {
  const p = arc(hz)
  assert.ok(Math.hypot(p.x-reference.x,p.z-reference.z)<.01)
}
