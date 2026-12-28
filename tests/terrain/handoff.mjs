// Evaluate the packed skinned actors with the production IK, without a WebGL context.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { createServer } from 'vite'

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const server = await createServer({
  configFile: false, envDir: false, server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
  plugins: [{
    name: 'dual-grip',
    load(id) {
      if (id.endsWith('/src/scene/engine.ts'))
        return "import {PerspectiveCamera} from 'three';export const cam=new PerspectiveCamera(),loader={}"
    },
  }],
})


try {
  const load = name => server.ssrLoadModule('/src/scene/' + name + '.ts')
  const { cam, loader: engine } = await load('engine')
  engine.loadAsync = async url => {
    const b = await readFile('public' + url)
    return loader.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), '')
  }
  const { loadPlayer } = await load('player')
  const { human, bag } = await load('cast')
  const player = await loadPlayer()
  assert.ok(player.root.getObjectByName('Arrival_Near'), 'exercise the published student')
  const {beginHandoff} = await load('handoff')
  const {gripYaw,rollCase} = await load('arrival')
  const {root:box,grip,retract} = bag()
  retract(.039/.298)
  const a = new Group()
  a.add(player.root)
  const cohort = [0,1,8].map(id=>human(id,'volunteer'))
  const point = new Vector3()
  const clear = ()=>false
  let maxGap = 0, shortest = Infinity, maxStep = 0, jobs = 0
  for (const hz of [20,60,144]) for (const [j,partner] of cohort.entries()) {
    const b=partner.root, dt=1/hz
    const level=(x,z)=>j===1 ? .025*x-.018*z : 0
    a.rotation.y=[0,.75,-.75][j]
    a.position.set(0,0,0)
    b.position.copy(a.localToWorld(new Vector3(1.02,0,1.26)))
    b.position.y=level(b.position.x,b.position.z)
    b.rotation.y=a.rotation.y+Math.PI
    cam.position.set(0,1,-3)
    rollCase(box,a,0,0,1,level,false,false,true)
    const palms=[a,b].map(root=>root.getObjectByName('PalmGrip'))
    let clock=0
    function pose(hands, speed, reset=false){
      for(const [actor,root,target] of [[player,a,hands.player],[partner,b,hands.helper]]){
        const motion={reset,turn:0,gaze:.64*hands.attention,vertical:0,air:0,railYaw:gripYaw(root,grip)}
        const args=[root===b?speed:0,false,!!target,undefined,target,motion]
        if(actor===player)actor.pose(clock,dt,...args)
        else actor.pose(clock,...args)
      }
      clock+=dt
    }
    pose({player:a.worldToLocal(grip.getWorldPosition(point)),attention:0},0,true)
    for(const returning of [false,true]){
      const run=beginHandoff(j,returning,a,b,box,grip,level,clear,false)
      assert.ok(run)
      let together=0, free=0, drift=0
      const previous=box.position.clone()
      const q=box.quaternion.clone()
      for(let i=0;i<5*hz && !run.done;i++){
        run.update(dt,false)
        assert.ok(!run.failed)
        pose(run.hands,run.speed)
        run.afterPose(dt)
        const [one,two]=palms.map(p=>grip.worldToLocal(p.getWorldPosition(new Vector3())))
        const dist=v=>Math.hypot(Math.max(0,Math.abs(v.x)-.068),v.y,v.z)
        const error=Math.min(dist(one),dist(two))
        maxGap=Math.max(maxGap,error)
        if(error>.015){ free++;drift+=box.position.distanceTo(previous) }
        if(Math.max(dist(one),dist(two))<.009 && one.distanceTo(two)>.08)together+=dt
        maxStep=Math.max(maxStep,previous.distanceTo(box.position)/dt)
        assert.ok(q.angleTo(box.quaternion)<.001)
        previous.copy(box.position)
      }
      shortest=Math.min(shortest,together)
      console.log({hz,j,returning,done:run.done,phase:run.phase,free,together,drift})
      assert.ok(run.done)
      assert.equal(free,0)
      assert.ok(together>=.18)
      jobs++
    }
    assert.equal(beginHandoff(j,false,a,b,box,grip,level,()=>true,false),undefined)
  }
  console.log({jobs,maxGap,shortest,maxStep})
  assert.ok(maxStep<2)
}finally{
  await server.close()
}
