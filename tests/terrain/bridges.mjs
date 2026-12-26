import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

// Keep the actual Three.js deck, terrain and LOD updates. Only browser
// resources are stubbed; no canvas or graphics device is required.
const server=await createServer({
 configFile:false,server:{middlewareMode:true,hmr:false,watch:null},
 optimizeDeps:{noDiscovery:true},
 plugins:[{name:'bridge-test',load(id){
  if(id.endsWith('/src/scene/engine.ts'))return `
   import * as T from 'three'
   export const {clamp,lerp}=T.MathUtils,ramp=x=>clamp(x,0,1)
   export const V=T.Vector3,wetness={},clockTime={},world=new T.Scene()
   export const sheet=()=>new T.Texture(),texture=()=>new T.Texture()
  `
 }}]
})
try{
 const load=name=>server.ssrLoadModule('/src/scene/'+name+'.ts')
 const {world}=await load('engine')
 const {mountLandscape,updateTerrain}=await load('landscape')
 const {land}=await load('xiangan')
 mountLandscape()
 world.updateMatrixWorld(true)
 const terrain=world.getObjectByName('Terrain')
 const ray=new T.Raycaster()
 function surface(object,x,z,dir=-1){
  ray.ray.origin.set(x,-dir*200,z)
  ray.ray.direction.set(0,dir,0)
  const [hit]=ray.intersectObject(object)
  assert.ok(hit,object.name+' missing at '+x+','+z)
  return hit.point.y
 }
 assert.equal(land.deckHeight(0,0),undefined)
 let maxError=0,minOverlap=Infinity
 for(const b of land.bridges){
  const deck=world.getObjectByName(b.name+'桥')
  // Both triangles of every panel, including the buried approaches.
  for(let i=1;i<b.sections.length;i++){
   const a=b.sections[i-1].t,c=b.sections[i].t
   for(const [u,v] of [[.23,-.73],[.37,.7],[.81,-.52],[.68,.86]]){
    const [x,,z]=b.point(a+(c-a)*u,v*b.half)
    const error=Math.abs(surface(deck,x,z)-land.deckHeight(x,z))
    assert.ok(error<.00002,b.name+' contact error '+error)
    maxError=Math.max(maxError,error)
   }
  }
 }
 // Check both ends against the actual coarse land surface, not the
 // continuous survey. The second viewpoint used to expose the Boxue soffit.
 for(const eye of [[0,0],[80,-498],[-590,-1450],[1000,-900],[-173,-498]]){
  updateTerrain(...eye)
  for(const b of land.bridges){
   const deck=world.getObjectByName(b.name+'桥')
   for(const end of [0,1])for(const offset of [0,2,5,9.99]){
    const t=end?b.length+offset:-offset
    for(const v of [-.99,0,.99]){
     const [x,,z]=b.point(t,v*b.half)
     const ground=surface(terrain,x,z),bottom=surface(deck,x,z,1)
     assert.ok(bottom<ground,b.name+' unsupported at '+x+','+z)
     minOverlap=Math.min(minOverlap,ground-bottom)
     if(offset>9)assert.ok(surface(deck,x,z)<ground,b.name+' exposed end cap')
    }
   }
  }
 }
 // Trace the bicycle footprint over the span and both approaches. Keep
 // moving the terrain origin to include chunk splits during the crossing.
 const {level,obstacle}=await load('site')
 let contacts=0,travel=0,maxPitch=0
 for(const b of land.bridges){
  const distance=b.length+20,n=Math.ceil(distance/.5)
  travel+=distance
  for(let i=0;i<=n;i++){
   const t=distance*i/n-10,[x,,z]=b.point(t,0)
   updateTerrain(x,z)
   const heights=[]
   for(const offset of [-.55,0,.55]){
    const [u,,v]=b.point(t+offset,0)
    assert.equal(obstacle(u,v,.39),'',b.name+' blocked at '+t)
    heights.push(level(u,v))
    contacts++
   }
   const pitch=Math.abs(heights[2]-heights[0])/1.1
   assert.ok(pitch<.085,b.name+' wheel grade '+pitch)
   maxPitch=Math.max(maxPitch,pitch)
  }
 }
 console.log({bridges:land.bridges.length,maxError,minOverlap,contacts,travel,maxPitch})
}finally{await server.close()}
