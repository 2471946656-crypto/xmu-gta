// Evaluate the packed skinned actors with the production IK, without a WebGL context.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Group, Vector3 } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { createServer } from 'vite'
import { handoffPairs } from './contactSamples.mjs'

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
  const pairs = await handoffPairs(load)
  const {beginHandoff} = await load('handoff')
  const {gripYaw,rollCase} = await load('arrival')
  const point = new Vector3()
  // Run both the original approach and constrained stations where any
  // additional step by the helper would clip an obstacle. The luggage may roll.
  const starts = [[1.02,1.26],[.912,.4],[.912,.27],[.912,.53],[.976,.36],[.96,.14],[.912,.66]]
  let maxGap = 0, shortest = Infinity, maxStep = 0, jobs = 0
  for (const [k,[x,z]] of starts.entries()) for (const hz of [20,60,144]) for (const pair of pairs) {
    const {index:j,rig,player,helper:partner,box,grip}=pair
    const a=new Group().add(player.root)
    const b=partner.root, dt=1/hz
    const level=(x,z)=>j===1 ? .025*x-.018*z : 0
    a.rotation.y=[0,.75,-.75][j]
    a.position.set(0,0,0)
    b.position.copy(a.localToWorld(new Vector3(x,0,z)))
    b.position.y=level(b.position.x,b.position.z)
    const initial=b.position.clone()
    const blocked=(px,pz,radius)=>k>0 && radius===.25 && Math.hypot(px-initial.x,pz-initial.z)>.001
    b.rotation.y=a.rotation.y+Math.PI
    cam.position.set(0,1,-3)
    rollCase(box,a,0,0,1,level,false,false,true)
    const palms=[a,b].map(root=>root.getObjectByName('PalmGrip'))
    let clock=0
    function pose(hands, speed, reset=false){
      for(const [actor,root,target] of [[player,a,hands.player],[partner,b,hands.helper]]){
        const motion={reset,handoff:hands.phase ? hands : undefined,turn:0,gaze:.64*hands.attention,vertical:0,air:0,railYaw:gripYaw(root,grip)}
        const args=[root===b?speed:0,false,!!target,undefined,target,motion]
        if(actor===player)actor.pose(clock,dt,...args)
        else actor.pose(clock,...args)
      }
      clock+=dt
    }
    pose({player:a.worldToLocal(grip.getWorldPosition(point)),attention:0},0,true)
    for(const returning of [false,true]){
      const run=beginHandoff(j,returning,a,b,box,grip,level,blocked,false)
      const label=JSON.stringify({hz,j,rig,x,z,returning})
      assert.ok(run,label)
      let together=0, firstContact, free=0, drift=0, commits=0
      const inject = j===0 && returning
      let opened=false
      const actorBones = [a,b].map(root=>{
        const bones=root.getObjectsByProperty('isBone',true)
        const joint=key=>bones.find(bone=>bone.name.endsWith('_'+key))
        return {root, ankle:joint('FootL'), support:joint('FootR'), head:joint('Head'), pelvis:joint('Pelvis')}
      })
      const previous=box.position.clone()
      const q=box.quaternion.clone()
      for(let i=0;i<5*hz && !run.done;i++){
        run.update(dt,false)
        assert.ok(!run.failed,label+' '+run.phase)
        pose(run.hands,run.speed)
        // Interrupt one window with a real palm at its target but no valid grasp.
        if(inject && !opened && firstContact!==undefined && (i-firstContact)*dt>=.12){
          palms[0].userData.grasped=false
          opened=true
        }
        const changed = run.afterPose(dt)
        const [one,two]=palms.map(p=>grip.worldToLocal(p.getWorldPosition(new Vector3())))
        const dist=v=>Math.hypot(Math.max(0,Math.abs(v.x)-.068),v.y,v.z)
        const error=Math.min(dist(one),dist(two))
        maxGap=Math.max(maxGap,error)
        if(error>.015){ free++;drift+=box.position.distanceTo(previous) }
        const valid = Math.max(dist(one),dist(two))<.009 && one.distanceTo(two)>.08 &&
          palms.every(p=>p.userData.grasped)
        if(valid)firstContact??=i
        else firstContact=undefined
        if(changed){
          commits++
          assert.ok(valid && run.committed && !run.done)
          together=(i-firstContact)*dt
          assert.ok(together>=.2-1e-9, 'continuous actual grip at transfer')
          assert.equal(run.afterPose(dt),false,'the same pose cannot commit twice')
          for(const {root,ankle,support,head,pelvis} of actorBones){
            const front=root.worldToLocal(ankle.getWorldPosition(point)).z
            const rear=root.worldToLocal(support.getWorldPosition(point)).z
            assert.ok(front-rear>.1,'step into double support before release')
            assert.ok(head.getWorldDirection(point).y<-.24,'look down at the grip')
            assert.ok(pelvis.position.z>.03,'lean into the shared load')
          }
          if(rig==='Zhi'){
            const headY=actorBones[1].head.getWorldDirection(point).y
            for(const eye of ['WelcomeA_EyeL','WelcomeA_EyeR'])
              assert.ok(b.getObjectByName(eye).getWorldDirection(point).y<headY-.08,'eyes follow the grip '+label)
            assert.ok(b.getObjectByName('WelcomeA_Pass').rotation.x<-.05,'badge tips away from the chest '+label)
          }
        }
        maxStep=Math.max(maxStep,previous.distanceTo(box.position)/dt)
        assert.ok(q.angleTo(box.quaternion)<.001)
        previous.copy(box.position)
      }
      shortest=Math.min(shortest,together)
      assert.ok(run.done,label+' '+run.phase)
      assert.equal(free,0,label+' unheld distance '+drift)
      if(k>0)assert.ok(b.position.distanceTo(initial)<.001,label+' left station')
      assert.equal(commits,1)
      if(inject)assert.ok(opened)
      jobs++
    }
    assert.equal(beginHandoff(j,false,a,b,box,grip,level,()=>true,false),undefined)
  }
  console.log({jobs,maxGap,shortest,maxStep})
  assert.equal(jobs,168)
  assert.ok(maxStep<2)
}finally{
  await server.close()
}
