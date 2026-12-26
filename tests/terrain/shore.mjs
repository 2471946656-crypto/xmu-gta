import assert from 'node:assert/strict'
import * as T from 'three'
import {createServer} from 'vite'

// Keep the actual Three.js basins, terrain and LOD updates. Only browser
// resources are stubbed; no canvas or graphics device is required.
const server=await createServer({
 configFile:false,server:{middlewareMode:true,hmr:false,watch:null},
 optimizeDeps:{noDiscovery:true},
 plugins:[{name:'shore-test',load(id){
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
 const {terrainFloor}=await load('site')
 const shore=world.getObjectByName('Shoreline').geometry
 const p=shore.attributes.position
 const cache=new Map()
 function h(x,z){
  const k=x*4096+z
  if(!cache.has(k))cache.set(k,Math.fround(terrainFloor(x,z)))
  return cache.get(k)
 }
 // The near surface is affine between grid lines and fan diagonals.
 // At every intersection the elevation is a mix of at most three samples.
 function near(x,z){
  const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j
  const a=h(i,j),b=h(i+1,j),c=h(i,j+1),d=h(i+1,j+1)
  if((i+j)&1)return u+v<=1?a+(b-a)*u+(c-a)*v:d+(c-d)*(1-u)+(b-d)*(1-v)
  return u>=v?a+(b-a)*u+(d-b)*v:a+(d-c)*u+(c-a)*v
 }
 let minCover=Infinity,minEmbed=Infinity,edges=0
 for(const w of land.waters){
  const level=Math.fround(w.level)
  const basin=world.children.find(o=>o.name===w.name&&o.geometry.attributes.position.getY(0)===level)
  assert.ok(basin,w.name)
  const top=basin.geometry.attributes.position
  const contour=new Set(),idx=basin.geometry.index.array
  const vertex=k=>[top.getX(k),top.getY(k),top.getZ(k)].join(',')
  for(let i=0;i<idx.length;i+=3)for(let j=0;j<3;j++){
   const key=[vertex(idx[i+j]),vertex(idx[i+(j+1)%3])].sort().join('/')
   if(!contour.delete(key))contour.add(key)
  }
  const start=edges*2
  for(let i=0;i<w.points.length;i++,edges++){
   const a=edges*2,b=i===0?start+2*(w.points.length-1):a-2
   const x=p.getX(a),z=p.getZ(a),u=p.getX(b),v=p.getZ(b)
   assert.deepEqual([x,p.getY(a),z],[Math.fround(w.points[i][0]),level,Math.fround(w.points[i][1])])
   const key=[[x,level,z].join(','),[u,level,v].join(',')].sort().join('/')
   assert.ok(contour.delete(key),w.name+' disconnected water edge')
   assert.deepEqual([p.getX(a+1),p.getZ(a+1)],[x,z])
   assert.deepEqual([...shore.index.array.subarray(6*edges,6*edges+6)],[b,b+1,a,a,b+1,a+1])
   function check(t){
    const y=near(x+(u-x)*t,z+(v-z)*t)
    minCover=Math.min(minCover,y-level)
    assert.ok(y>=level,w.name+' exposed at '+x+','+z+' t='+t)
   }
   check(0)
   for(const [s,e] of [[x,u],[z,v],[x+z,u+v],[x-z,u-v]])
    for(let k=Math.floor(Math.min(s,e))+1;k<Math.max(s,e);k++)check((k-s)/(e-s))
   // Each fan (also when stitched) lies inside an aligned 8 m cell.
   // All morph targets and triangle samples are convex combinations of
   // cell vertices. Bound every intermediate blend, not just four LODs.
   const bottom=Math.max(p.getY(a+1),p.getY(b+1))
   for(let j=8*Math.floor(Math.min(x,u)/8);j<=Math.max(x,u);j+=8)
    for(let k=8*Math.floor(Math.min(z,v)/8);k<=Math.max(z,v);k+=8)
     for(let m=j;m<=j+8;m++)for(let n=k;n<=k+8;n++)
      minEmbed=Math.min(minEmbed,h(m,n)-bottom)
  }
  assert.equal(contour.size,0,w.name+' open water edge')
 }
 // The low road beside Xipu used to leave 20 cm of water in mid-air.
 updateTerrain(489,-691)
 const ray=new T.Raycaster(new T.Vector3(488.6,100,-691.4),new T.Vector3(0,-1,0))
 const [hit]=ray.intersectObject(world.getObjectByName('Terrain'))
 assert.ok(Math.abs(hit.point.y-near(488.6,-691.4))<1e-5)
 assert.equal(land.waters.length,11)
 assert.ok(minEmbed>0,'shoreline foundation exposed at coarse LOD')
 assert.equal(shore.index.count,edges*6)
 console.log({basins:land.waters.length,edges,minCover,minEmbed})
}finally{await server.close()}
