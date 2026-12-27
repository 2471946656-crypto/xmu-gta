import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Raycaster, Triangle, Vector3 } from 'three'

const sites=JSON.parse(readFileSync(new URL('../../tools/terrain/sites.json',import.meta.url),'utf8'))
const {points}=sites[17].features.find(f=>f.osm==='way/947171132')

// Union projected faces on a 20 cm grid. The deck spans the building in
// just two large triangles, so sampling vertices would miss its interior.
export function checkEngineeringFootprint(scene){
 const xs=points.map(p=>p[0]),zs=points.map(p=>p[1])
 const x0=Math.min(...xs),z0=Math.min(...zs),step=.2
 const nx=Math.ceil((Math.max(...xs)-x0)/step),nz=Math.ceil((Math.max(...zs)-z0)/step)
 const midZ=(z0+Math.max(...zs))/2
 const covered=new Uint8Array(nx*nz),sample=new Vector3()
 function fill(a,b,c){
  const left=Math.max(0,Math.floor((Math.min(a.x,b.x,c.x)-x0)/step))
  const right=Math.min(nx,Math.ceil((Math.max(a.x,b.x,c.x)-x0)/step))
  const low=Math.max(0,Math.floor((Math.min(a.z,b.z,c.z)-z0)/step))
  const high=Math.min(nz,Math.ceil((Math.max(a.z,b.z,c.z)-z0)/step))
  for(let i=left;i<right;i++)for(let j=low;j<high;j++){
   if(covered[i*nz+j])continue
   sample.set(x0+(i+.5)*step,0,z0+(j+.5)*step)
   if(Triangle.containsPoint(sample,a,b,c))covered[i*nz+j]=1
  }
 }
 scene.updateMatrixWorld(true)
 for(const root of scene.children){
  if(!/^(Portico|Research|Crown|PlantDeck)/.test(root.name))continue
  root.traverse(node=>{
   if(!node.isMesh)return
   const {index,attributes:{position}}=node.geometry
   const vertices=Array.from({length:position.count},(_,i)=>
    new Vector3().fromBufferAttribute(position,i).applyMatrix4(node.matrixWorld).setY(0))
   const vertex=i=>vertices[index?index.getX(i):i]
   for(let i=0;i<(index?.count??position.count);i+=3)fill(vertex(i),vertex(i+1),vertex(i+2))
  })
 }
 // The surveyed outline is a rotated rectangle. East is positive Z.
 assert.equal(points.length,4)
 const [a,b,c,d]=points.map(([x,z])=>new Vector3(x,0,z))
 let total=0,hits=0,east=0,eastHits=0
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
  sample.set(x0+(i+.5)*step,0,z0+(j+.5)*step)
  if(!Triangle.containsPoint(sample,a,b,c)&&!Triangle.containsPoint(sample,a,c,d))continue
  const hit=covered[i*nz+j]
  total++
  hits+=hit
  if(sample.z>midZ){east++;eastHits+=hit}
 }
 const coverage=hits/total,eastCoverage=eastHits/east
 console.log({engineeringSamples:total,coverage,eastCoverage})
 assert.ok(coverage>.97&&eastCoverage>.97,'Engineering footprint short of OSM way 947171132')
}

// A footprint alone cannot distinguish a glazed podium from a full-height wing.
export function checkPodium(plot,base,obstacle){
 const ray=new Raycaster(new Vector3(),new Vector3(),0,5)
 function first(x,h,z,dx,dy,dz){
  ray.ray.origin.set(x,base+h,z)
  ray.ray.direction.set(dx,dy,dz)
  return ray.intersectObject(plot,true)[0]?.object.material.name
 }
 for(const side of [-1,1]){
  const z=-951+57*side
  assert.equal(first(779,2.5,z,0,0,-side),'CampusGlass')
  assert.equal(first(779,5.1,z,0,0,-side),'CampusPale')
  assert.equal(first(779,10,z,0,0,-side),undefined)
  assert.equal(first(738,10,z,0,0,-side),'CampusRed')
  assert.equal(first(779,12,-951+34*side,0,-1,0),'Rooflight')
 }
 assert.equal(first(794,2.5,-936,-1,0,0),'CampusGlass')
 assert.ok(obstacle(788,-906,.43))
 assert.equal(obstacle(778,-906,.43,9),'')
 // Leave room to turn around alongside the ramp rail, not just walk single file.
 for(let z=-945;z>=-980;z-=.25)
  for(const x of [791.3,791.84,792.38])assert.equal(obstacle(x,z,.43),'')
}
