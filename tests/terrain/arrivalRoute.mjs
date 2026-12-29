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
  'scene/kit': 'export const jingxianKit=async()=>{},scatterKit=async()=>{},jingxianKitPrefix="kit"',
  sound: 'export const contact=()=>{}, travel=()=>{}',
  pauseMenu: `export let onSave
    export function installPauseMenu(opts) {
      onSave = opts.onSave
      return { isOpen: () => false, syncHudHidden() {} }
    }`,
}

const server = await createServer({
  configFile: false, envDir: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [{ name: 'arrival-route', load(id) { return stubs[id.split('/src/').at(-1).replace(/\.ts$/, '')] } }],
})

let next, time
const storage = new Map(), slot = 'jingxian1'
const globals = new Map(), footer = {}
const browser = {
  window: new EventTarget(), HTMLElement: class {}, document: { querySelector: selector => selector === 'footer' ? footer : {} },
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
  const { onSave } = await server.ssrLoadModule('/src/pauseMenu.ts')
  function checkPauseSave(expectedMessage) {
    const previous = storage.get(slot)
    key('KeyT') // Make the pending save distinguishable from the previous one.
    const write = localStorage.setItem
    try {
      localStorage.setItem = () => { throw new DOMException('Full', 'QuotaExceededError') }
      const failed = onSave()
      assert.equal(failed.ok, false)
      assert.match(failed.message, /保存失败/)
      assert.equal(storage.get(slot), previous)
    } finally {
      localStorage.setItem = write
    }
    assert.deepEqual(onSave(), { ok: true, message: expectedMessage })
    assert.equal(JSON.parse(storage.get(slot)).mode, (JSON.parse(previous).mode + 1) % 3)
  }
  checkPauseSave('✓ 已保存当前位置与进度')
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
  // At spawn the camera is still behind the player and Zhi uses a lower tier.
  const zhi = ['Near','Middle','Far'].map(tier => helper.getObjectByName('Zhi_'+tier))
  assert.ok(zhi.every(mesh=>mesh?.isSkinnedMesh), 'route requires the new volunteer')
  assert.equal(zhi.filter(mesh=>mesh.visible).length,1)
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
    assert.ok(sample(from).gap < .001 && sample(to).gap > .1)
    key('KeyE')
    ownership(save(), state.status)
    let sharedSince, sharedMs, released = false, done = 0, peakStep = 0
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
      assert.ok(Math.hypot(last.x - player.parent.position.x, last.z - player.parent.position.z) >= .44, label + ' case at student feet')
      assert.ok(Math.hypot(last.x - prev.x, last.z - prev.z) >= .44, label + ' case at helper feet')
      assert.ok(Math.min(a.gap, b.gap) < .001, label + ' loose case at frame ' + frame)
      if (Math.max(a.gap, b.gap) < .009 && Math.abs(a.x - b.x) > .075 &&
          from.userData.grasped && to.userData.grasped) {
        if (sharedSince === undefined) key('KeyE') // Repeating E cannot skip the release.
        sharedSince ??= frame
      } else sharedSince = undefined
      const p = save()
      assert.deepEqual([p.lx, p.lz], [last.x, last.z])
      if (!done && p.status !== state.status) {
        assert.ok(zhi[0].visible, label + ' handoff must use the detailed volunteer')
        assert.ok(sharedSince !== undefined, label + ' ownership must change before release')
        sharedMs = (frame - sharedSince) * 1000 / 60
        assert.ok(sharedMs >= 200, label + ' commit before 200 ms continuous contact')
        assert.match(footer.textContent, /正在收手/)
        key('KeyE')
        done = frame
      }
      if (done && a.gap > .08 && b.gap < .001) released = true
      assert.equal(p.arrival.transferId, Number(!!done), label + ' duplicate or missing commit')
      ownership(p, state.status + Number(!!done))
    }
    assert.ok(done && released && sample(to).gap < .001 && sample(from).gap > .1, label + ' timeout')
    const final = save()
    assert.deepEqual(final.path, outgoing ? [[final.x, final.z]] : [])
    console.log(label, { frames: done, sharedMs, peakStepMm: Math.round(peakStep * 1000) })
    return final
  }

  // The preferred station here coincides with two classmates chatting.
  // No approach, exchange or refusal may put a volunteer inside them.
  const angle=4.299
  restore({...gate,x:9.47,z:21.384,yaw:angle,heading:angle,lx:9.55,lz:20.94})
  key('KeyE')
  for(let f=0;f<210;f++) {
    tick()
    assert.ok(Math.hypot(helper.position.x-9.47,helper.position.z-22.38)>.55)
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
  checkPauseSave('✓ 报到完成 · 已保存当前进度')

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

  // Lose the tab while a request is pending or a grip is partly established.
  // Real browser keyup events may never arrive for keys held across blur.
  restore(gate)
  key('KeyE')
  window.onblur()
  tick(160)
  ownership(save(),0)
  for (const code of ['KeyW','ShiftLeft','ArrowRight']) key(code,true)
  tick(6)
  window.onblur()
  const stopped = save()
  tick(30)
  const resumed = save()
  assert.deepEqual([resumed.x,resumed.z,resumed.yaw], [stopped.x,stopped.z,stopped.yaw])

  function partialGrip(state) {
    restore(state)
    key('KeyE')
    const both = () => [student,volunteer].every(hand => hand.userData.grasped && sample(hand).gap < .009)
    for (let i=0;i<240 && !both();i++) tick()
    assert.ok(both())
    tick(8)
    ownership(save(),state.status)
  }
  partialGrip(gate)
  window.onblur()
  tick(160)
  ownership(save(),0)
  assert.match(footer.textContent,/帮你拉箱子/)

  for (const state of [gate,desk]) {
    partialGrip(state)
    next(time += 301) // Real time elapsed with no intervening pose samples.
    tick(11)
    ownership(save(),state.status) // 183 ms of fresh contact, still too soon.
    tick()
    ownership(save(),state.status+1)
    window.onblur()
    next(time += 700)
    tick(60)
    ownership(save(),state.status+1)
    assert.equal(save().arrival.transferId,1)
  }

  // A blocked standing point should admit a nearby alternative and remember
  // the parked pose through K/L. Also check a helper that is already in place.
  const { bounds } = await server.ssrLoadModule('/src/scene/site.ts')
  const remove = bounds(gate.x-1.04, gate.x-1.03, gate.z-.405, gate.z-.395, 1, '测试立柱')
  const alternate = transfer('alternate', gate)
  remove()
  assert.ok(Math.abs(alternate.people[0][1] - accepted.people[0][1]) > .1)
  assert.ok(alternate.arrival.parked)
  restore(alternate)
  assert.ok(Math.hypot(helper.position.x-alternate.people[0][0],helper.position.z-alternate.people[0][1]) < .001)
  transfer('in place', {...gate,people:alternate.people})
  for (const arrival of [undefined, {version:1,transferId:-1,parked:[]}, {version:99}]) {
    restore({...accepted,arrival})
    assert.deepEqual(save().arrival, {version:1,transferId:0,parked:true,grounded:false})
    ownership(save(), 1)
  }

  const bikeGate = {...gate,bx:11.25,bz:19.95}
  for (const state of [bikeGate,desk]) {
    restore(state)
    key('KeyE')
    for (let i=0;i<240 && !footer.textContent.includes('正在收手');i++) tick()
    assert.match(footer.textContent,/正在收手/)
    const committed = save()
    ownership(committed,state.status+1)
    key('KeyQ')
    key('KeyE')
    tick()
    ownership(save(),state.status+1)
    key('KeyL')
    tick(60)
    ownership(save(),state.status+1)
    assert.equal(save().arrival.transferId,1)
    assert.ok(sample(state.status ? student : volunteer).gap < .001)
    if (!state.status) {
      key('KeyF')
      tick(2)
      assert.ok(save().ride)
      ownership(save(),1)
      assert.equal(world.getObjectByName('RackStraps'),undefined,'helper is carrying the case')
    }
  }

  // A remote box must not be pulled magically onto a bike or registered.
  for (const state of [desk, {...desk,status:2,helper:-1,path:[]}]) {
    restore({...state,lx:desk.x,lz:desk.z+63,bx:desk.x+1,bz:desk.z})
    assert.doesNotMatch(footer.textContent,/^E/)
    key('KeyE')
    tick(100)
    ownership(save(),state.status)
    assert.equal(save().arrival.transferId,0)
    if (state.status===2) {
      key('KeyF')
      assert.equal(save().ride,false)
    }
    assert.equal(save().arrival.grounded,true)
    key('KeyL')
    tick(10)
    assert.equal(save().lz,desk.z+63,'a remote box cannot follow through the map')
    assert.match(footer.textContent,/G 找回行李/)
    key('KeyG')
    assert.equal(save().arrival.grounded,false)
    assert.ok(Math.hypot(box.position.x-desk.x,box.position.z-desk.z)<3)
    key('KeyE')
    tick(240)
    ownership(save(),state.status+1)
  }

  // Missing, delayed and mid-transaction semantic nodes. Restore old nodes
  // after timeout and make sure a stale request cannot commit on its own.
  function missing(node) {
    const name = node.name
    node.name = 'unavailable'
    return () => {node.name = name}
  }
  for (const node of [student,volunteer,rail]) {
    restore(gate)
    const recover = missing(node)
    key('KeyE')
    tick(61)
    recover()
    tick(140)
    ownership(save(),0)
    assert.equal(save().arrival.transferId,0)
    assert.match(footer.textContent,/帮你拉箱子/)
  }
  restore(gate)
  const ready = missing(student)
  key('KeyE')
  tick(10)
  ownership(save(),0)
  ready()
  tick(200)
  ownership(save(),1)
  restore(gate)
  key('KeyE')
  for (let i=0;i<240 && sample(volunteer).gap>=.001;i++) tick()
  assert.ok(sample(volunteer).gap<.001)
  const repair = missing(rail)
  tick()
  repair()
  tick(120)
  ownership(save(),0)
  assert.equal(save().arrival.transferId,0)
  console.log('Arrival: blocked station, interrupted recovery, old saves, remote case and missing grips passed')
} finally {
  for (const [k, previous] of globals) {
    if (previous) Object.defineProperty(globalThis, k, previous)
    else delete globalThis[k]
  }
  await server.close()
}
