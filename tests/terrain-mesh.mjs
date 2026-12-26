import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {createTerrainMesh} from '../src/scene/terrainMesh.ts'

// Curvature in both axes exercises both possible diagonals and LOD seams.
const height=(x,z)=>6*Math.sin(x/4)*Math.cos(z/9)+x*.01

function checkSurface(root){
 const edges=new Map(),sizes=new Set()
 let area=0
 for(const {geometry:g} of root.children){
  const {min,max}=g.boundingBox
  const {position:p,normal:n,uv}=g.attributes
  const width=max.x-min.x
  sizes.add(width)
  const idx=g.index.array,count=Math.min(g.drawRange.count,idx.length)
  function edge(a,b){
   const x=p.getX(a),z=p.getZ(a),u=p.getX(b),v=p.getZ(b)
   if(x===u&&(x===min.x||x===max.x)){
    if(x===-1152||x===1536)return
   }else if(z===v&&(z===min.z||z===max.z)){
    if(z===-2688||z===384)return
   }else return
   const start=x+','+z,end=u+','+v
   const other=edges.get(end+'/'+start)
   if(!other){
    edges.set(start+'/'+end,{a,b,p,n})
    return
   }
   for(const [s,t] of [[a,other.b],[b,other.a]]){
    assert.equal(p.getY(s),other.p.getY(t),'shared edge height')
    assert.equal(n.getX(s),other.n.getX(t),'shared normal x')
    assert.equal(n.getY(s),other.n.getY(t),'shared normal y')
    assert.equal(n.getZ(s),other.n.getZ(t),'shared normal z')
    assert.equal(uv.getX(s),p.getX(s))
    assert.equal(uv.getY(s),-p.getZ(s))
   }
   edges.delete(end+'/'+start)
  }
  let twiceArea=0
  for(let i=0;i<count;i+=3){
   const a=idx[i],b=idx[i+1],c=idx[i+2]
   const x=p.getX(a),z=p.getZ(a)
   const cross=(p.getZ(b)-z)*(p.getX(c)-x)-(p.getX(b)-x)*(p.getZ(c)-z)
   if(!(cross>0))assert.fail('inverted or degenerate terrain face')
   twiceArea+=cross
   if(x<=min.x+8||x>=max.x-8||z<=min.z+8||z>=max.z-8){
    edge(a,b);edge(b,c);edge(c,a)
   }
  }
  assert.equal(twiceArea,2*width*width)
  area+=twiceArea/2
 }
 assert.equal(area,2688*3072)
 assert.equal(edges.size,0,'unpaired interior edges')
 assert.deepEqual([...sizes].sort((a,b)=>a-b),[48,96,192,384])
}

test('terrain covers all quadrants and stitches every LOD across moves',()=>{
 const mesh=createTerrainMesh(height,new T.MeshStandardMaterial())
 for(const [x,z] of [[0,0],[72.5,-95.5],[-438.75,-1473.5],[1424,-2431]]){
  mesh.update(x,z)
  checkSurface(mesh.root)
  // Compare the collision sampler against real Three.js front-facing triangles.
  for(const [u,v] of [[.2,.7],[1.2,.4],[1.7,.8],[-.4,-.8],[70.5,-21.3]]){
   const X=x+u,Z=z+v
   const ray=new T.Raycaster(new T.Vector3(X,100,Z),new T.Vector3(0,-1,0))
   const [hit]=ray.intersectObject(mesh.root)
   assert.ok(hit)
   assert.ok(Math.abs(mesh.sample(X,Z)-hit.point.y)<1e-5)
  }
 }
 assert.equal(mesh.sample(0,0),height(0,0))
 mesh.dispose()
})

test('terrain reuses tiles, rejects corrupt heights and releases owned geometry',()=>{
 const mat=new T.MeshBasicMaterial()
 let samples=0,released=0
 const mesh=createTerrainMesh((x,z)=>{samples++;return height(x,z)},mat)
 const initial=samples
 mesh.update(0,0)
 assert.equal(samples,initial)
 // Cross a complete strip of four parent tiles, then reverse at its seam.
 // The work should be spread out, with at most one fresh tile per update.
 for(let i=108;i<150;i++){
  const before=samples
  mesh.update(0,-i*.5)
  assert.ok(samples-before<=2500)
 }
 const afterSplit=samples
 mesh.update(0,-72)
 mesh.update(0,-72.5)
 assert.equal(samples,afterSplit)
 checkSurface(mesh.root)
 const visible=[...mesh.root.children]
 for(const tile of visible)tile.geometry.addEventListener('dispose',()=>released++)
 mat.addEventListener('dispose',()=>assert.fail('caller owns the material'))
 mesh.update(122,-1440)
 mesh.dispose()
 assert.equal(released,visible.length)
 assert.equal(mesh.root.children.length,0)
 assert.throws(()=>createTerrainMesh(()=>NaN,mat),/Invalid terrain height/)
})
