// Flat-ground diagnostic. Both tracks use the same packed model and the
// same heel/toe samples. Keep this and the old equations out of the game.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Group,Vector3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import {createServer} from 'vite'
import {soleSamples} from './contactSamples.mjs'

// This comparison only drives W, W+Shift, release, or S at full pace.
// Before the first turn the previous solver used the uncorrected gait
// sample. At full stride the outgoing foot aimed at the hips. In stance
// the old solver remapped the ankle first and then pivoted in rig space.
const previousPlant = `
  import {footPlant as current} from '/src/scene/footPlant.ts'
  export function footPlant(width,height) {
    const feet = current(width,height)
    const { advance, solve } = feet
    const last = {}
    const {cos,sin} = Math
    let x = 0, z = 0, dx = 0, dz = 0
    const wrap = x => Math.atan2(Math.sin(x),Math.cos(x))
    let turned = false, angle = 0, turn = 0, lag = 0, cap = 0
    feet.advance = (matrix,dt,reset,speed,travel) => {
      if (reset) turned = false
      const e = matrix.elements
      const heading = Math.atan2(e[8],e[10])
      const u = e[12]-x, v = e[14]-z
      dx = cos(heading)*u-sin(heading)*v
      dz = sin(heading)*u+cos(heading)*v
      x = e[12]
      z = e[14]
      turn = wrap(heading-angle)
      angle = heading
      cap = 19*dt
      lag = advance(matrix,dt,reset || speed < .1,speed,travel)
      if (Math.abs(lag) > 1e-6) turned = true
      if (turned && travel < 1) throw Error('Reference requires constant pace during turns')
      return lag
    }
    feet.solve = (side,x,z,stance,q,pitch) => {
      const toe = side*.087, prev = last[side]
      const facing = prev ? wrap(prev.yaw-turn-toe) : 0
      const swinging = !stance || !prev?.planted
      const shoe = solve(side,x,z,stance,q,pitch)
      if (!turned) Object.assign(shoe,{x,z,yaw:toe,active:false,lift:0})
      else if (swinging) {
        const t = Math.min(1,2.1*q)
        const delta = wrap(lag-facing)*(stance ? 1 : t*t*(3-2*t))
        shoe.yaw = toe + facing + Math.max(-cap,Math.min(cap,delta))
      } else {
        // Preserve the original evaluation order. A round trip through
        // world space breaks ties differently along a perfectly flat sole.
        const c = cos(turn), s = sin(turn)
        const px = (c*width*prev.x - s*height*prev.z-dx)/width
        const pz = (s*width*prev.x + c*height*prev.z-dz)/height
        shoe.x = px + prev.pivot*(sin(toe+facing)-sin(shoe.yaw))
        shoe.z = pz + prev.pivot*(cos(toe+facing)-cos(shoe.yaw))
      }
      last[side] = {...shoe}
      return shoe
    }
    return feet
  }
`

function previousStep(p,forward,running,dt) {
  const pace = forward ? running ? 4.55 : 1.72 : 0
  const speed = p.speed + Math.sign(pace-p.speed)*Math.min(10*dt,Math.abs(pace-p.speed))
  const delta = p.yaw + Math.atan2(0,forward) - p.heading
  const turn = forward ? Math.atan2(Math.sin(delta),Math.cos(delta))*Math.min(1,dt*16) : 0
  const heading = p.heading + turn
  return { x:p.x + Math.sin(heading)*speed*dt, z:p.z - Math.cos(heading)*speed*dt, speed, heading }
}

function shoeTracker(root,side) {
  const {sole,vertex} = soleSamples(root,side)
  const last = new Vector3()
  let anchor, total, after
  return (stats,reset,changed) => {
    if (reset) anchor = undefined
    let index, height = Infinity
    for (const i of sole) {
      const y = vertex(i).y
      if (y < height) { height = y; index = i }
    }
    assert.ok(Number.isFinite(height))
    if (height > .002) { anchor = undefined; return }
    if (anchor !== undefined) {
      const p = vertex(anchor)
      const step = Math.hypot(p.x-last.x,p.z-last.z)
      total += step
      if (changed) after += step
      stats.slip = Math.max(stats.slip,total)
      stats.after = Math.max(stats.after,after)
    } else {
      stats.contacts++
      total = after = 0
    }
    last.copy(vertex(index))
    anchor = index
  }
}

async function sample(previous) {
  let referenceLoaded = false
  const server = await createServer({
    configFile:false, envDir:false, server:{middlewareMode:true,hmr:false,watch:null},
    optimizeDeps:{noDiscovery:true},
    plugins:[{
      name:'compare-towing', enforce:'pre',
      resolveId(id,importer) {
        if (previous && id === './footPlant' && importer?.endsWith('/scene/cast.ts')) return '\0previous-plant'
      },
      load(id) {
        if (id === '\0previous-plant') { referenceLoaded = true; return previousPlant }
        if (id.endsWith('/scene/engine.ts')) return 'import {PerspectiveCamera} from "three";export const cam=new PerspectiveCamera(),loader={}'
      },
    }],
  })
  try {
    const load = name => server.ssrLoadModule('/src/scene/'+name+'.ts')
    const {loader,cam} = await load('engine')
    const parser = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    loader.loadAsync = async url => {
      const b = await readFile('public'+url)
      return parser.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
    }
    const {walkController} = await server.ssrLoadModule('/src/character/controller.ts')
    const {rollCase,gripYaw,groundProbe} = await load('arrival')
    const {bag} = await load('cast')
    const {loadPlayer} = await load('player')
    const actor = await loadPlayer(), root = new Group()
    assert.equal(referenceLoaded,previous,'reference foot solver')
    root.add(actor.root)
    assert.ok(root.getObjectByName('Arrival_Near'))
    const {root:box,grip,retract} = bag()
    retract(.039/.298)
    const palm = root.getObjectByName('PalmGrip'), point = new Vector3(), rail = new Vector3()
    const flat = () => 0, ground = groundProbe(root,flat)
    const feet = ['L','R'].map(side=>shoeTracker(root,side))
    const runs = []
    for (const hz of [20,60,144]) for (const running of [false,true]) for (const reverse of [false,true]) {
      const stats = {hz,pace:running?'run':'walk',key:reverse?'S':'release',slip:0,after:0,contacts:0,gap:0}
      const dt = 1/hz
      for (const sign of [-1,1]) {
        const motor = walkController()
        const p = {x:0,z:0,heading:0,yaw:0,speed:0}
        root.position.set(0,0,0)
        root.rotation.y = Math.PI
        rollCase(box,root,0,0,1,flat,false,false,true)
        for (let i=0; i<=2*hz; i++) {
          const t = i/hz, reset = i===0, changed = t>=.8
          const forward = !changed ? 1 : reverse ? -1 : 0
          p.yaw = changed && reverse ? sign*.01 : 0
          const heading = p.heading
          const next = previous ? previousStep(p,forward,running,dt) :
            motor.step(p,{forward,side:0,loaded:true,running},dt,()=>false)
          Object.assign(p,next)
          root.position.set(p.x,0,p.z)
          root.rotation.y = Math.PI-p.heading
          cam.position.copy(root.position).z -= 4
          rollCase(box,root,box.position.x,box.position.z,dt,flat,false,false,reset)
          root.worldToLocal(grip.getWorldPosition(rail))
          actor.pose(t+(sign>0?.37:0),dt,p.speed,false,true,undefined,rail,{
            turn:(heading-p.heading)/dt,air:0,vertical:0,gaze:0,ground,railYaw:gripYaw(root,grip),reset,
          })
          root.updateMatrixWorld(true)
          stats.gap = Math.max(stats.gap,grip.getWorldPosition(rail).distanceTo(palm.getWorldPosition(point)))
          for (const shoe of feet) shoe(stats,reset,changed)
        }
      }
      assert.ok(stats.contacts>0 && Number.isFinite(stats.slip+stats.gap))
      runs.push(stats)
    }
    return runs
  } finally {
    await server.close()
  }
}

const old = await sample(true), now = await sample(false)
const mm = x => (1000*x).toFixed(2)
console.log('Hz pace key slipOld_mm slipNew_mm afterOld_mm afterNew_mm contactsOld contactsNew gripOld_mm gripNew_mm')
for (const [i,b] of now.entries()) {
  const a = old[i]
  console.log(b.hz,b.pace,b.key,mm(a.slip),mm(b.slip),mm(a.after),mm(b.after),a.contacts,b.contacts,mm(a.gap),mm(b.gap))
}
