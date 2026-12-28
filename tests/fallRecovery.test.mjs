import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FALL_DURATION,
  FALL_LANDING_SPEED,
  FALL_UNLOCK,
  createFallRecovery,
  sampleFallPose,
} from '../src/character/fallRecovery.ts'

test('fallRecovery ignores normal flat hops and completes a hard-landing recovery', () => {
  const f = createFallRecovery()
  assert.equal(f.triggerLanding(4.0, 0, -1), false)
  assert.equal(f.active, false)

  assert.equal(f.triggerLanding(FALL_LANDING_SPEED + 0.5, 0, -1), true)
  assert.equal(f.active, true)
  let t = 0
  let totalDist = 0
  let unlockedAt = -1
  while (f.active) {
    const step = f.step(1 / 60)
    t += 1 / 60
    totalDist += Math.hypot(step.dx, step.dz)
    if (!step.locked && unlockedAt < 0) unlockedAt = t
  }
  assert.ok(t >= FALL_DURATION - 0.05 && t <= FALL_DURATION + 0.05)
  assert.ok(unlockedAt >= FALL_UNLOCK - 0.05 && unlockedAt <= FALL_UNLOCK + 0.05)
  assert.ok(totalDist > 0.25 && totalDist < 1.0, `unexpected tumble slide ${totalDist}`)
  // Grace period blocks immediate re-triggering.
  assert.equal(f.trigger(1, 0, 3), false)
  f.step(2.1)
  assert.equal(f.trigger(1, 0, 3), true)
})

test('sampleFallPose stays grounded, finite, and moves through prone -> kneel -> stand', () => {
  const start = sampleFallPose(0)
  const prone = sampleFallPose(0.65 / FALL_DURATION)
  const kneel = sampleFallPose(1.35 / FALL_DURATION)
  const end = sampleFallPose(1)
  assert.equal(start.weight, 0)
  assert.equal(end.weight, 0)
  assert.equal(prone.weight, 1)
  assert.ok(prone.pelvisY <= 0.28, `expected prone pelvisY <= 0.28, got ${prone.pelvisY}`)
  assert.ok(prone.pelvisPitch > 1.0, `expected prone pitch > 1.0, got ${prone.pelvisPitch}`)
  assert.ok(kneel.pelvisY > prone.pelvisY + 0.2 && kneel.pelvisY < 0.72)
  assert.ok(kneel.rightAnkle[2] > 0.15, 'right foot plants forward to push up')
  for (let i = 0; i <= 40; i++) {
    const p = sampleFallPose(i / 40)
    const vals = [
      p.weight, p.pelvisY, p.pelvisZ, p.pelvisPitch, p.pelvisRoll,
      p.chestPitch, p.chestYaw, p.headPitch, p.headYaw,
      ...p.leftAnkle, ...p.rightAnkle, ...p.leftWrist, ...p.rightWrist,
    ]
    assert.ok(vals.every(Number.isFinite))
    assert.ok(p.leftAnkle[1] >= 0.05 && p.rightAnkle[1] >= 0.05, 'ankles clear ground')
    assert.ok(p.leftWrist[1] >= 0.05 && p.rightWrist[1] >= 0.05, 'wrists clear ground')
  }
})
