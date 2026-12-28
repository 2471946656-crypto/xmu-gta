export type Footprint = [minX:number,maxX:number,minZ:number,maxZ:number]
export type District = {
 id:string
 url:string
 bounds:Footprint[]
 loadRadius:number
 unloadRadius:number
 // Reserve narrow entrances during async decode and shader warm-up.
 reserve?:()=>()=>void
 canRetry?:(x:number,z:number)=>boolean
 collisions?:()=>()=>void
}

function distanceSquared([left,right,back,front]:Footprint,x:number,z:number){
 const dx=Math.max(left-x,0,x-right),dz=Math.max(back-z,0,z-front)
 return dx*dx+dz*dz
}

export type StreamUpdater = ((x:number,z:number,scale?:number,maxExtraInFlight?:number)=>void) & {
 readonly pending:number
}

// Keep a single in-flight request even if a saved game moves the player twice.
// Recheck demand after decoding and shader warmup. Until mounted, the
// pending request owns the asset and must release it if either step fails.
export function streamDistricts<T extends District,Asset>(
 registry:T[],load:(district:T)=>Promise<Asset>,mount:(district:T,asset:Asset)=>void,
 release:(asset:Asset)=>void,
 warmup?:(district:T,asset:Asset)=>Promise<void>,
):StreamUpdater{
 const states=registry.map(d=>({
  d,wanted:false,retryAt:0,pending:false,
  detach:undefined as (()=>void)|undefined
 }))
 async function enter(state:typeof states[number]){
  const {d}=state
  state.pending=true
  let cancel:(()=>void)|undefined
  try{
   cancel=d.reserve?.()
   const asset=await load(d)
   try{
    if(state.wanted&&warmup)await warmup(d,asset)
    if(!state.wanted)return
    mount(d,asset)
    const remove=d.collisions?.()
    state.detach=()=>{remove?.();release(asset)}
    state.retryAt=0
   }finally{
    if(!state.detach)release(asset)
   }
  }catch(error){
   state.retryAt=performance.now()+5000
   console.warn('Failed to load district '+d.id,error)
  }finally{
   cancel?.()
   state.pending=false
  }
 }
 const update=function(x:number,z:number,scale=1,maxExtraInFlight=Infinity){
  const effectiveScale=Number.isFinite(scale)&&scale>1?scale:1
  let inFlight=states.reduce((n,s)=>n+(s.pending?1:0),0)
  for(const state of states){
   const {d}=state
   const baseRadius=state.wanted?d.unloadRadius:d.loadRadius
   const inBase=d.bounds.some(box=>distanceSquared(box,x,z)<=baseRadius*baseRadius)
   const scaledRadius=baseRadius*effectiveScale
   const inScaled=effectiveScale>1&&d.bounds.some(box=>distanceSquared(box,x,z)<=scaledRadius*scaledRadius)
   state.wanted=inBase||inScaled
   if(!state.wanted){
    state.detach?.()
    state.detach=undefined
   }else if(!state.detach&&!state.pending&&performance.now()>=state.retryAt){
    if(!inBase&&inFlight>=maxExtraInFlight)continue
    // Walls were absent during backoff. Never reintroduce a reservation
    // around a player who walked into the empty footprint in that time.
    if(state.retryAt&&d.canRetry&&!d.canRetry(x,z))continue
    inFlight++
    void enter(state)
   }
  }
 } as StreamUpdater
 Object.defineProperty(update,'pending',{
  get:()=>states.reduce((n,s)=>n+(s.pending?1:0),0),
 })
 return update
}
