import * as T from 'three'

type Height = (x:number,z:number)=>number

// Each level doubles the sample spacing, from 1 m underfoot to 8 m on
// the skyline. Keep the origin on every lattice, including negative tiles.
const cells=48, stride=cells+1, count=stride*stride, largest=384
const minX=-1152,maxX=1536,minZ=-2688,maxZ=384
const split=1.25
const key=(x:number,z:number,size:number)=>((x-minX)*4096+z-minZ)*8+size/cells

// A fan per 2x2 cells. Where the neighbour has half as many vertices,
// omit the odd boundary vertex. The shared edge is then a single segment
// on BOTH sides, including at corners with two coarser neighbours.
function indices(mask:number){
 const result:number[]=[]
 for(let j=0;j<cells;j+=2)for(let i=0;i<cells;i+=2){
  const a=i+j*stride,b=a+2*stride,c=b+2,d=a+2,m=a+stride+1
  function side(p:number,q:number,skip:number){
   if(skip)result.push(m,p,q)
   else result.push(m,p,(p+q)/2,m,(p+q)/2,q)
  }
  side(a,b,i===0?mask&1:0)
  side(b,c,j===cells-2?mask&2:0)
  side(c,d,i===cells-2?mask&4:0)
  side(d,a,j===0?mask&8:0)
 }
 return new Uint16Array(result)
}
const patterns=Array.from({length:16},(_,i)=>indices(i))

// The fan's diagonal passes through the odd/odd vertex in each cell.
// At half-grid positions we need only two endpoints, even on a diagonal.
function endpoints(i:number,j:number){
 const u=i>>1,v=j>>1,a=v*stride+u
 if(!(j&1))return [a,a+(i&1)]
 if(!(i&1))return [a,a+stride]
 return (u+v)&1?[a+1,a+stride]:[a,a+stride+1]
}

function makeTile(x:number,z:number,size:number,height:Height,material:T.Material,parent?:Tile){
 const step=size/cells
 const geo=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(3*count),3)
 const normal=new T.BufferAttribute(new Float32Array(3*count),3)
 const uv=new T.BufferAttribute(new Float32Array(2*count),2)
 // Static height and normal plus their projections onto the parent triangles.
 const base=new Float32Array(4*count),target=parent?new Float32Array(4*count):null
 const dx=parent?(x-parent.x)/step:0,dz=parent?(z-parent.z)/step:0
 for(let j=0,k=0;j<=cells;j++)for(let i=0;i<=cells;i++,k++){
  const X=x+i*step,Z=z+j*step
  if(parent&&target){
   const [a,b]=endpoints(i+dx,j+dz)
   for(let n=0;n<4;n++)target[4*k+n]=(parent.base[4*a+n]+parent.base[4*b+n])*.5
  }
  const h=target&&!(i&1)&&!(j&1)?target[4*k]:height(X,Z)
  if(!Number.isFinite(h))throw Error('Invalid terrain height at '+X+', '+Z)
  pos.setXYZ(k,X,h,Z)
  uv.setXY(k,X,-Z)
  base[4*k]=h
 }
 // Central differences use a one-sample halo. Adjacent chunks share the
 // same shading normal even when their interiors have different slopes.
 for(let j=0,k=0;j<=cells;j++)for(let i=0;i<=cells;i++,k++){
  const X=x+i*step,Z=z+j*step
  const nx=(i?base[4*(k-1)]:Math.fround(height(X-step,Z)))-
           (i<cells?base[4*(k+1)]:Math.fround(height(X+step,Z)))
  const nz=(j?base[4*(k-stride)]:Math.fround(height(X,Z-step)))-
           (j<cells?base[4*(k+stride)]:Math.fround(height(X,Z+step)))
  const length=Math.sqrt(nx*nx+4*step*step+nz*nz)
  if(!Number.isFinite(length))throw Error('Invalid terrain normal at '+X+', '+Z)
  base[4*k+1]=nx/length
  base[4*k+2]=2*step/length
  base[4*k+3]=nz/length
  normal.setXYZ(k,nx/length,2*step/length,nz/length)
 }
 if(parent){
  pos.setUsage(T.DynamicDrawUsage)
  normal.setUsage(T.DynamicDrawUsage)
 }
 geo.setAttribute('position',pos)
 geo.setAttribute('normal',normal)
 geo.setAttribute('uv',uv)
 geo.setAttribute('color',new T.BufferAttribute(new Uint8Array(3*count).fill(255),3,true))
 geo.setIndex(new T.BufferAttribute(patterns[0].slice(),1))
 // Parent projections are convex combinations of a subset of these samples.
 geo.computeBoundingBox()
 geo.boundingSphere=geo.boundingBox!.getBoundingSphere(new T.Sphere())
 const mesh=new T.Mesh(geo,material)
 mesh.receiveShadow=true
 mesh.name='Terrain '+x+','+z+' / '+step+'m'
 return {x,z,size,mesh,base,target,mask:0,used:0,lastX:Infinity,lastZ:Infinity}
}
type Tile={x:number,z:number,size:number,mesh:T.Mesh,base:Float32Array,
 target:Float32Array|null,mask:number,used:number,lastX:number,lastZ:number}

// A split happens at 1.25 parent widths. At a shared edge the coarse
// neighbour is still at full detail (distance <= 1.25 + 1 widths), while
// the fine neighbour has converged to the parent (>= 2 * 1.25 widths).
function morph(tile:Tile,x:number,z:number){
 const {size,base,target,mesh}=tile
 if(!target)return
 const start=(split+1)*size,end=2*split*size
 // Moving parallel to a transition strip leaves its blend unchanged.
 const dx=Math.max(Math.abs(tile.x-x),Math.abs(tile.x+size-x))
 const dz=Math.max(Math.abs(tile.z-z),Math.abs(tile.z+size-z))
 const u=dx<=start?Infinity:x,v=dz<=start?Infinity:z
 if(tile.lastX===u&&tile.lastZ===v)return
 tile.lastX=u;tile.lastZ=v
 const {position,normal}=mesh.geometry.attributes
 for(let i=0;i<count;i++){
  const d=Math.max(Math.abs(position.getX(i)-x),Math.abs(position.getZ(i)-z))
  const t=Math.max(0,Math.min(1,(d-start)/(end-start))),s=1-t,k=4*i
  position.setY(i,base[k]*s+target[k]*t)
  normal.setXYZ(i,base[k+1]*s+target[k+1]*t,base[k+2]*s+target[k+2]*t,base[k+3]*s+target[k+3]*t)
 }
 position.needsUpdate=normal.needsUpdate=true
}

export function createTerrainMesh(height:Height,material:T.Material){
 const root=new T.Group(),tiles=new Map<number,Tile>()
 root.name='Terrain'
 let eyeX=Infinity,eyeZ=Infinity,frame=0
 function update(px:number,pz:number){
  if(!Number.isFinite(px)||!Number.isFinite(pz))return
  const X=Math.round(px*2)*.5,Z=Math.round(pz*2)*.5
  if(X===eyeX&&Z===eyeZ)return
  eyeX=X;eyeZ=Z
  frame++
  let pending:{x:number,z:number,parent:Tile,gap:number}|undefined
  function distance(x:number,z:number,size:number){
   return Math.max(0,x-X,X-x-size,z-Z,Z-z-size)
  }
  function visit(x:number,z:number,size:number,parent?:Tile){
   const id=key(x,z,size)
   let tile=tiles.get(id)
   if(!tile){
    tile=makeTile(x,z,size,height,material,parent)
    tiles.set(id,tile)
   }
   tile.used=frame
   const d=distance(x,z,size)
   if(size>cells&&d<split*size){
    tile.mesh.removeFromParent()
    const half=size/2
    for(let i=0;i<2;i++)for(let j=0;j<2;j++)visit(x+i*half,z+j*half,half,tile)
    return
   }
   // Ahead of a split, amortise the four children across movement updates.
   // Keep them a little longer on retreat to avoid thrashing at a threshold.
   const gap=d-split*size
   if(size>cells&&gap<24){
    const half=size/2
    for(let i=0;i<2;i++)for(let j=0;j<2;j++){
     const a=x+i*half,b=z+j*half,child=tiles.get(key(a,b,half))
     if(child){
      child.used=frame
      child.mesh.removeFromParent()
     }else if(gap<16&&(!pending||gap<pending.gap))pending={x:a,z:b,parent:tile,gap}
    }
   }
   function coarse(a:number,b:number){
    const w=size*2
    return a>=minX&&b>=minZ&&a<maxX&&b<maxZ&&
      distance(Math.floor(a/w)*w,Math.floor(b/w)*w,w)>=split*w
   }
   const mask=!parent?0:(coarse(x-size,z)?1:0)|(coarse(x,z+size)?2:0)|
                          (coarse(x+size,z)?4:0)|(coarse(x,z-size)?8:0)
   if(mask!==tile.mask){
    const geo=tile.mesh.geometry,index=geo.index!
    index.array.set(patterns[mask])
    index.needsUpdate=true
    geo.setDrawRange(0,patterns[mask].length)
    tile.mask=mask
   }
   morph(tile,X,Z)
   if(!tile.mesh.parent)root.add(tile.mesh)
  }
  for(let x=minX;x<maxX;x+=largest)for(let z=minZ;z<maxZ;z+=largest)visit(x,z,largest)
  if(pending){
   const {x,z,parent}=pending,size=parent.size/2
   const tile=makeTile(x,z,size,height,material,parent)
   tile.used=frame
   tiles.set(key(x,z,size),tile)
  }
  for(const [id,tile] of tiles)if(tile.used!==frame){
   tile.mesh.removeFromParent()
   tile.mesh.geometry.dispose()
   tiles.delete(id)
  }
 }

 // Interpolate the actual near-field triangles for feet and tyres. Outside
 // full resolution the caller still gets the continuous survey height.
 function sample(x:number,z:number){
  const a=Math.floor(x/cells)*cells,b=Math.floor(z/cells)*cells
  const tile=tiles.get(key(a,b,cells))
  if(!tile||Math.max(Math.abs(x-eyeX),Math.abs(z-eyeZ))>2*cells)return height(x,z)
  const i=Math.floor(x-a),j=Math.floor(z-b),u=x-a-i,v=z-b-j
  const k=4*(j*stride+i),h=tile.base
  const p=h[k],q=h[k+4],r=h[k+4*stride],s=h[k+4*stride+4]
  if((i+j)&1)return u+v<=1?p+(q-p)*u+(r-p)*v:s+(r-s)*(1-u)+(q-s)*(1-v)
  return u>=v?p+(q-p)*u+(s-q)*v:p+(s-r)*u+(r-p)*v
 }
 function dispose(){
  root.clear()
  for(const tile of tiles.values())tile.mesh.geometry.dispose()
  tiles.clear()
 }
 update(0,0)
 return {root,update,sample,dispose}
}
