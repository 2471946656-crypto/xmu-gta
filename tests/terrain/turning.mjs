// Exercise the player through the same rotating parent used by game.ts.
// The planted contact is a skinned vertex, never the actor or the ankle.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { createServer } from 'vite'
import { soleSamples } from './contactSamples.mjs'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const server = await createServer({
  configFile: false, envDir: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [{
    name: 'turning',
    load(id) {
      if (id.endsWith('/src/scene/engine.ts'))
        return "import {PerspectiveCamera} from 'three';export const cam=new PerspectiveCamera(),loader={}"
    },
  }],
})

function contact(root, side) {
  const { sole, vertex } = soleSamples(root,side)
  const joint = root.getObjectsByProperty('isBone',true).find(b => b.name.endsWith('_Foot'+side))
  assert.ok(joint, 'missing ankle ' + side)
  const point = new Vector3()
  const prev = new Vector3(), ankle = new Vector3()
  let index, drift = 0
  return (level, stats, reset) => {
    let low = Infinity, k
    for (const i of sole) {
      const p = vertex(i)
      const height = p.y - level(p.x,p.z)
      if (height < low) { low = height; k = i }
    }
    const p = joint.getWorldPosition(point)
    if (!reset) stats.step = Math.max(stats.step,ankle.distanceTo(p))
    ankle.copy(p)
    stats.min = Math.min(stats.min, low)
    if (low > .002) {
      index = undefined
      return false
    }
    if (reset || !index) {
      stats.contacts++
      drift = 0
    } else {
      const p = vertex(index)
      drift += Math.hypot(p.x-prev.x,p.z-prev.z)
      stats.slip = Math.max(stats.slip, drift)
    }
    prev.copy(vertex(k))
    index = k
    return true
  }
}

try {
  const load = name => server.ssrLoadModule('/src/scene/' + name + '.ts')
  const { loader: engine, cam } = await load('engine')
  engine.loadAsync = async url => {
    const b = await readFile('public'+url)
    return loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')
  }
  const { loadPlayer } = await load('player')
  const { groundProbe } = await load('arrival')
  const { human } = await load('cast')
  const player = await loadPlayer(), parent = new Group()
  parent.add(player.root)
  function actor(root, pose) {
    root.updateMatrixWorld(true)
    const pelvis = root.getObjectsByProperty('isBone',true).find(b => b.name.endsWith('_Pelvis'))
    return { root, pose, pelvis, feet: ['L','R'].map(s => contact(root,s)) }
  }
  const hero = actor(parent,player.pose)
  const walker = human(4)
  const npc = actor(walker.root,(t,dt,...args) => walker.pose(t,...args))
  const point = new Vector3()
  const flat = () => 0
  const slope = (x,z) => .12*x-.18*z
  function series(fps, speed, degrees, ramp, level = flat, phases = 8, subject = hero) {
    const { root, pose, pelvis, feet } = subject
    const dt = 1/fps, goal = degrees*Math.PI/180
    const stats = { slip: 0, step: 0, contacts: 0, min: 0, height: Infinity, flight: 0, frames: 0 }
    const ground = groundProbe(root,level)
    for (let k = 0; k < phases; k++) for (const sign of [-1,1]) {
      const start = 2.95*sign
      root.position.set(0,0,0)
      for (let i = -fps/2; i <= fps*Math.ceil(1.1 + (ramp?goal/1.85:0)); i++) {
        const reset = i === -fps/2
        const prev = reset ? start : root.rotation.y
        const remaining = sign*goal + start - prev
        const turn = i<0 ? 0 : ramp ? sign*Math.min(Math.abs(remaining),dt*1.85) :
          Math.atan2(Math.sin(remaining), Math.cos(remaining))*Math.min(1,16*dt)
        const yaw = root.rotation.y = prev+turn
        const p = root.position
        p.x += Math.sin(yaw)*speed*dt
        p.z += Math.cos(yaw)*speed*dt
        p.y = level(p.x,p.z)
        cam.position.copy(p).z -= 4
        pose(k/phases+i*dt,dt,speed,false,false,undefined,undefined,
          { turn:turn/dt, air:0, vertical:0, gaze:0, ground, reset })
        root.updateMatrixWorld(true)
        stats.height = Math.min(stats.height,pelvis.getWorldPosition(point).y-p.y)
        const left = feet[0](level,stats,reset), right = feet[1](level,stats,reset)
        if (!left && !right) stats.flight++
        stats.frames++
      }
    }
    const name = [subject===hero?'player':'walker',fps,speed,degrees,
      ramp?'curve':'cut',level===flat?'flat':'slope'].join(' ')
    const message = name + ' ' + JSON.stringify(stats)
    console.log(name, (1000*stats.slip).toFixed(2)+' mm', stats.contacts+' contacts')
    assert.ok(stats.contacts >= phases*8, message)
    assert.ok(stats.min > -.001 && stats.height > .74, message)
    assert.ok(stats.step*fps < 13.5, message)
    if (speed < 2) assert.equal(stats.flight,0,message)
    else assert.ok(stats.flight/stats.frames > .28 && stats.flight/stats.frames < .46,message)
    const limit = ramp ? .008 : level===slope ? .03 : degrees===90 ? .016 : .045
    assert.ok(stats.slip < limit,message)
  }

  // b241931 at 60 Hz, eight starting phases and both directions. Maximum
  // accumulated slip within one stance on 90° / 180° cuts measured 458 / 905
  // mm walking and 350 / 690 mm running. Also test turns through ±π.
  for (const speed of [1.72,4.55]) for (const degrees of [90,180]) {
    series(60,speed,degrees,false)
    series(60,speed,degrees,true,flat,2)
  }
  series(60,1.72,90,false,slope)
  for (const fps of [20,144]) series(fps,1.72,180,false,flat,2)
  series(60,1.72,90,false,flat,4,npc)
  series(60,4.55,180,false,flat,4,npc)

  // Brake halfway through a reversal. The old support must release before
  // idle, and a teleport must reproduce that same neutral stance immediately.
  const ankles = ['L','R'].map(side => parent.getObjectByName('CampusB_Foot'+side))
  const last = ankles.map(() => new Vector3())
  parent.position.set(0,0,0)
  for (let i = -30; i <= 60; i++) {
    const speed = i < 4 ? 1.72 : 0
    const yaw = parent.rotation.y = i < 0 ? 0 : Math.PI*(1-(1-16/60)**(i+1))
    parent.position.x += Math.sin(yaw)*speed/60
    parent.position.z += Math.cos(yaw)*speed/60
    const reset = i===-30 || i===60
    if (i===60) parent.position.set(18,0,-30)
    cam.position.copy(parent.position).z -= 4
    player.pose(i/60,1/60,speed,false,false,undefined,undefined,
      {turn:0,air:0,vertical:0,gaze:0,reset})
    parent.updateMatrixWorld(true)
    ankles.forEach((foot,k) => {
      const p = parent.worldToLocal(foot.getWorldPosition(point))
      if (i>4 && !reset) assert.ok(last[k].distanceTo(p)<.19,'braking ankle jump')
      if (i===60) assert.ok(last[k].distanceTo(p)<.001,'stale contact after teleport')
      last[k].copy(p)
    })
  }

  // Replay real acceleration and braking as well as the constant-speed
  // comparison above. Run the case solver before sampling the skinned feet.
  const {walkController} = await server.ssrLoadModule('/src/character/controller.ts')
  const {rollCase,gripYaw} = await load('arrival')
  const {bag} = await load('cast')
  const {root:box,grip,retract} = bag()
  retract(.039/.298)
  const rail = new Vector3(), palm = parent.getObjectByName('PalmGrip')
  const ground = groundProbe(parent,flat)
  for (const fps of [20,60,144]) for (const running of [false,true]) {
    const dt = 1/fps
    for (const reverse of [false,true]) {
      const stats = {slip:0,step:0,contacts:0,min:0,gap:0,flight:0}
      for (const sign of [-1,1]) {
        const locomotion = walkController()
        const p = {x:0,z:0,heading:0,yaw:0}
        parent.position.set(0,0,0)
        parent.rotation.y = Math.PI
        rollCase(box,parent,0,0,1,flat,false,false,true)
        for (let i=0; i<=2*fps; i++) {
          const t=i/fps, prev=p.heading, reset=i===0
          const forward=t<.8 ? 1 : reverse ? -1 : 0
          p.yaw=t>=.8 && reverse ? sign*.01 : 0
          const m=locomotion.step(p,{forward,side:0,loaded:true,running},dt,()=>false)
          Object.assign(p,m)
          parent.position.set(p.x,0,p.z)
          parent.rotation.y=Math.PI-p.heading
          cam.position.copy(parent.position).z-=4
          rollCase(box,parent,box.position.x,box.position.z,dt,flat,false,false,reset)
          parent.worldToLocal(grip.getWorldPosition(rail))
          player.pose(t+(sign>0?.37:0),dt,m.speed,false,true,undefined,rail,{
            turn:(prev-p.heading)/dt,air:0,vertical:0,gaze:0,ground,railYaw:gripYaw(parent,grip),reset,
          })
          parent.updateMatrixWorld(true)
          stats.gap=Math.max(stats.gap,grip.getWorldPosition(rail).distanceTo(palm.getWorldPosition(point)))
          const [left,right]=hero.feet.map(sample=>sample(flat,stats,reset))
          if (!left&&!right) stats.flight++
        }
      }
      const label = ['towing',fps,running?'run':'walk',reverse?'reverse':'stop'].join(' ')
      const message = label + ' ' + JSON.stringify(stats)
      console.log(label,(stats.slip*1000).toFixed(2)+' mm',stats.contacts+' contacts')
      assert.ok(stats.slip < (reverse ? .03 : .01),message)
      assert.ok(stats.step*fps < 13.5 && stats.min > -.001,message)
      assert.ok(stats.contacts >= 8 && stats.contacts <= 26,message)
      assert.ok(stats.gap < .001,message)
      if (!running) assert.equal(stats.flight,0,message)
    }
  }
} finally {
  await server.close()
}
