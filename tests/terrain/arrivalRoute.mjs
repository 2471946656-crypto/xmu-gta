// Drive the actual key handlers, frame loop, gate collision and packed actors.
// The renderer, streaming campus districts, sound and browser are inert here.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { createServer } from 'vite'

const stubs = {
  'scene/engine': `import * as T from 'three'
    export const world=new T.Scene(), cam=new T.PerspectiveCamera(62,1), loader={},
      renderer={domElement:{},render(){}}, texture=()=>new T.Texture(), light=()=>{}, prepare=()=>{},
      V=T.Vector3, pi=Math.PI, clamp=T.MathUtils.clamp, lerp=T.MathUtils.lerp, ramp=x=>clamp(x,0,1)`,
  world: `export * from './scene/engine'
    export * from './scene/site'
    export * from './scene/props'
    import {gateSolids} from './scene/site'
    export async function architecture(){gateSolids();return ()=>{}}`,
  'scene/southLab': 'export const restoreSouthLab=()=>{}',
  'scene/axis': 'export const restoreAxis=()=>{}',
  'scene/sorting': 'export const installSorting=async()=>{}',
  'scene/transit': 'export const installTransit=()=>()=>{}',
  'scene/campus': 'export const clearSouthOverlap=()=>false,southRevision=0',
  'scene/landscape': 'export const updateTerrain=()=>{}',
  'scene/kit': 'export const jingxianKit=async()=>{},jingxianKitPrefix="kit"',
  sound: 'export const contact=()=>{}, travel=()=>{}',
}

const server = await createServer({
  configFile: false, envDir: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [{ name: 'arrival-route', load(id) { return stubs[id.split('/src/').at(-1).replace(/\.ts$/, '')] } }],
})

let next, time
const storage = new Map(), slot = 'jingxian1'
const globals = new Map()
const browser = {
  window: new EventTarget(), HTMLElement: class {}, document: { querySelector: () => ({}) },
  requestAnimationFrame: cb => { next = cb }, onmousemove: null,
  localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
}
function key(code, down = false) {
  window.dispatchEvent(Object.assign(new Event('keydown'), { code }))
  if (!down) window.onkeyup({ code })
}
function tick(n = 1) {
  for (let i = 0; i < n; ++i) next(time += 1000 / 60)
}
function save() {
  storage.delete(slot)
  key('KeyK')
  return JSON.parse(storage.get(slot))
}
function restore(state) {
  storage.set(slot, JSON.stringify(state))
  key('KeyL')
  tick(60)
  const p = save()
  assert.deepEqual([p.x, p.z, p.status, p.helper], [state.x, state.z, state.status, state.helper])
}

try {
  const { loader, world } = await server.ssrLoadModule('/src/scene/engine.ts')
  const parser = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const assets = []
  loader.loadAsync = url => {
    const request = readFile('public' + url).then(b =>
      parser.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), ''))
    assets.push(request)
    return request
  }
  for (const [k, value] of Object.entries(browser)) {
    globals.set(k, Object.getOwnPropertyDescriptor(globalThis, k))
    Object.defineProperty(globalThis, k, { configurable: true, writable: true, value })
  }
  await server.ssrLoadModule('/src/game.ts')
  await Promise.all(assets)
  // Saturate the game's 50 ms startup clamp so asset I/O cannot shift the first pose.
  time = performance.now() + 100
  tick()
  const fresh = save()
  const gate = { ...fresh, x: 10.25, z: 19.95, lx: 9.836, lz: 20.27, yaw: 0, heading: 0 }
  assert.deepEqual(gate.people[0], [9.48, 18.2])
  // Old rehearsal, translated from (-.51,-.63) / (.51,.63), facing +Z.
  const rehearsal = {
    ...gate, yaw: Math.PI, heading: Math.PI, lx: gate.x + .414, lz: gate.z - .32,
    people: [[gate.x + 1.02, gate.z + 1.26], ...gate.people.slice(1)],
  }
  const desk = {
    ...fresh, x: 11.35, z: -37, lx: 10.3, lz: -35.6, status: 1, helper: 0,
    people: [[11.35, -35.85], ...gate.people.slice(1)], path: [[11.35, -37]],
  }
  const player = world.getObjectByName('Player'), helper = world.getObjectByName('WelcomeA 0')
  assert.ok(player.getObjectByName('Arrival_Near') && world.getObjectByName('XianganTabby'))
  const rail = world.getObjectByName('RailGrip'), box = rail.parent
  const student = player.getObjectByName('PalmGrip'), volunteer = helper.getObjectByName('PalmGrip')
  function sample(hand) {
    // The straight part of the crossbar extends 68 mm either side of RailGrip.
    const { x, y, z } = rail.worldToLocal(hand.getWorldPosition(new Vector3()))
    return { x, gap: Math.hypot(Math.max(0, Math.abs(x) - .068), y, z) }
  }
  function ownership(p, status) {
    assert.deepEqual([p.status, p.helper], [status, status === 1 ? 0 : -1])
  }

  function transfer(label, state) {
    restore(state)
    const outgoing = state.status === 0
    const [from, to] = outgoing ? [student, volunteer] : [volunteer, student]
    const last = box.position.clone(), angle = box.quaternion.clone(), prev = helper.position.clone()
    const start = prev.clone()
    assert.ok(sample(from).gap < .001 && sample(to).gap > .1)
    key('KeyE')
    ownership(save(), state.status)
    let shared = 0, longest = 0, released = false, done = 0, peakStep = 0
    for (let frame = 1; frame <= 240; ++frame) {
      tick()
      const a = sample(from), b = sample(to)
      const step = last.distanceTo(box.position)
      peakStep = Math.max(peakStep, step)
      assert.ok(step <= 5 / 60 + .001 && angle.angleTo(box.quaternion) <= 9 / 60 + .001, label + ' case jumped')
      assert.ok(prev.distanceTo(helper.position) <= 2 / 60, label + ' helper jumped')
      last.copy(box.position)
      angle.copy(box.quaternion)
      prev.copy(helper.position)
      assert.ok(Math.hypot(last.x - state.x, last.z - state.z) >= .44, label + ' case at student feet')
      assert.ok(Math.hypot(last.x - prev.x, last.z - prev.z) >= .44, label + ' case at helper feet')
      assert.ok(Math.min(a.gap, b.gap) < .001, label + ' loose case at frame ' + frame)
      if (Math.max(a.gap, b.gap) < .009 && Math.abs(a.x - b.x) > .075) {
        assert.ok(start.distanceTo(helper.position) > .45, label + ' approach')
        if (++shared === 1) key('KeyE') // Repeated input must not skip the release.
        longest = Math.max(longest, shared)
      } else shared = 0
      // Both palms must stay on separate sections for at least 200 ms at 60 Hz.
      if (longest >= 12 && a.gap > .08 && b.gap < .001) released = true
      const p = save()
      assert.deepEqual([p.x, p.z, p.lx, p.lz], [state.x, state.z, last.x, last.z])
      if (!done && p.status !== state.status) {
        assert.ok(released, label + ' ownership changed before release')
        done = frame
      }
      ownership(p, state.status + Number(!!done))
    }
    assert.ok(done && sample(to).gap < .001 && sample(from).gap > .1, label + ' timeout')
    const final = save()
    assert.deepEqual(final.path, outgoing ? [[state.x, state.z]] : [])
    console.log(label, { frames: done, shared: longest, peakStepMm: Math.round(peakStep * 1000) })
    return final
  }

  const accepted = transfer('gate', gate)
  // A stationary K/L must not apply the follow offset a second time.
  const expectedRotation = helper.quaternion.clone()
  key('KeyL')
  for (let i = 0; i < 60; ++i) {
    tick()
    const [x, z] = accepted.people[0]
    assert.ok(Math.hypot(helper.position.x - x, helper.position.z - z) < .001)
    assert.ok(helper.quaternion.angleTo(expectedRotation) < .001)
    assert.ok(Math.hypot(box.position.x - accepted.lx, box.position.z - accepted.lz) < .001)
    assert.ok(sample(volunteer).gap < .001)
  }
  ownership(save(), 1)
  key('KeyW', true)
  tick(160)
  window.onkeyup({ code: 'KeyW' })
  const following = save()
  ownership(following, 1)
  assert.ok(following.people[0][1] < accepted.people[0][1] - 1, 'follow after restore')
  transfer('rehearsal', rehearsal)
  transfer('return', desk)
  key('KeyE')
  ownership(JSON.parse(storage.get(slot)), 3) // Registration autosaves after return.

  // Interrupt at measured shared contact, independent of the approach duration.
  function interrupt(state, code) {
    restore(state)
    const [giver, receiver] = state.status ? [volunteer, student] : [student, volunteer]
    key('KeyE')
    for (let i = 0; i < 240 && sample(receiver).gap >= .001; ++i) tick()
    assert.ok(sample(student).gap < .001 && sample(volunteer).gap < .001)
    ownership(save(), state.status)
    key(code, true)
    tick(35)
    window.onkeyup({ code })
    tick(205)
    const p = save()
    ownership(p, state.status)
    if (code === 'KeyW') assert.ok(p.z < gate.z - .5, 'movement stays responsive')
    if (code === 'KeyF') {
      assert.ok(p.ride)
      assert.equal(box.getObjectByName('RackStraps')?.parent, box)
      key('KeyF')
      tick(60)
      assert.ok(!save().ride)
      assert.equal(world.getObjectByName('RackStraps'), undefined)
    }
    assert.ok(sample(giver).gap < .001 && sample(receiver).gap > .1)
    if (code === 'KeyQ') {
      key('KeyE')
      tick(240)
      ownership(save(), state.status + 1)
    }
  }
  for (const code of ['KeyQ', 'KeyL', 'KeyW', 'KeyF'])
    interrupt({ ...gate, bx: 11.25, bz: 19.95 }, code)
  for (const code of ['KeyQ', 'KeyL']) interrupt(desk, code)
} finally {
  for (const [k, previous] of globals) {
    if (previous) Object.defineProperty(globalThis, k, previous)
    else delete globalThis[k]
  }
  await server.close()
}
