import assert from 'node:assert/strict'
import {createServer} from 'vite'

const server=await createServer({
 configFile:false,server:{middlewareMode:true,watch:null,hmr:false},optimizeDeps:{noDiscovery:true}
})
try{
 const {land}=await server.ssrLoadModule('/src/scene/xiangan.ts')
 const {drawNorthwestPaths,northwestBlocked,diningPortal}=await server.ssrLoadModule('/src/scene/northwestSite.ts')
 const {default:plan}=await server.ssrLoadModule('/src/scene/northwest.json')
 // Sample the same texel centres as the 4096 × 4096 campus atlas. Start
 // only where a painted approach actually touches a campus road. Four-way
 // flood fill prevents a corner contact from masquerading as a path.
 const pitch=2304/4096,size=4096
 const ix=x=>Math.floor((x+1024)/pitch)
 const iz=z=>Math.floor((z+2240)/pitch)
 const state=new Uint8Array(size*size),queue=[]
 function fill(l,r,a,b,inside){
  for(let j=iz(a);j<=iz(b);j++)for(let i=ix(l);i<=ix(r);i++){
   const k=i+j*size,x=(i+.5)*pitch-1024,z=(j+.5)*pitch-2240
   if(state[k]||!inside(x,z)||northwestBlocked(x,z,.55,0,true))continue
   if(land.roadDistance(x,z)<0){state[k]=2;queue.push(k)}
   else state[k]=1
  }
 }
 let u,v,samples=0,maxRise=0,metres=0,maxMetreRise=0
 drawNorthwestPaths({
  save(){},restore(){},beginPath(){},stroke(){},
  fill(){},rect(x,z,w,d){fill(x,x+w,z,z+d,(a,b)=>a>=x&&a<=x+w&&b>=z&&b<=z+d)},
  moveTo(x,z){u=x;v=z},
  lineTo(x,z){
   const dx=x-u,dz=z-v,r=this.lineWidth/2,length=Math.hypot(dx,dz)
   // Check a full stride separately. A long ramp can pass every short
   // step yet still climb too steeply over a metre.
   const steps=Math.ceil(length)
   let last=land.height(u,v)
   for(let i=1;i<=steps;i++){
    const h=land.height(u+dx*i/steps,v+dz*i/steps)
    maxMetreRise=Math.max(maxMetreRise,Math.abs(h-last))
    last=h
    metres++
   }
   const n=Math.ceil(length*4)
   let y=land.height(u,v)
   for(let i=0;i<=n;i++){
    const a=u+dx*i/n,b=v+dz*i/n
    assert.ok(!northwestBlocked(a,b,.86,0,true)&&!land.blocked(a,b,.43),'blocked path at '+[a,b])
    const h=land.height(a,b)
    maxRise=Math.max(maxRise,Math.abs(y-h))
    y=h
    samples++
   }
   fill(Math.min(x,u)-r,Math.max(x,u)+r,Math.min(z,v)-r,Math.max(z,v)+r,(a,b)=>{
    const t=Math.max(0,Math.min(1,((a-u)*dx+(b-v)*dz)/(length*length)))
    return (a-u-dx*t)**2+(b-v-dz*t)**2<=r*r
   })
   u=x;v=z
  }
 })
 assert.ok(maxRise<.08,'quarter-metre rise '+maxRise)
 assert.ok(maxMetreRise<.25,'metre rise '+maxMetreRise)
 for(let i=0;i<queue.length;i++){
  const k=queue[i]
  for(const j of [k-1,k+1,k-size,k+size])if(state[j]===1){state[j]=2;queue.push(j)}
 }
 // B1 also has a direct approach from the road, across the former grass gap.
 for(let x=354;x<=398;x+=.5)for(const z of [-1266.35,-1265.5,-1264.65]){
  assert.equal(state[ix(x)+iz(z)*size],2,'B1 approach breaks at '+[x,z])
 }
 const entries=plan.doors.map(([key,x,z,angle])=>[key,x+1.5*Math.sin(angle),z+1.5*Math.cos(angle)])
 for(const [key,x,w] of plan.towers)for(const sign of [-1,1])entries.push([key,x+25.5*sign,-w])
 entries.push(['Dining',diningPortal.x-1.5,diningPortal.z])
 const buildings=new Set(entries.map(([key])=>key))
 assert.equal(buildings.size,67)
 assert.equal(entries.length,124)
 for(const [key,x,z] of entries){
  assert.equal(state[ix(x)+iz(z)*size],2,key+' disconnected at '+[x,z])
 }
 console.log({buildings:buildings.size,entries:entries.length,samples,maxRise,metres,maxMetreRise})
}finally{await server.close()}
