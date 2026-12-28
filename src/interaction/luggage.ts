// One authoritative assignment. An in-progress animation has no write access.
type State = {
  x: number, z: number, lx: number, lz: number,
  helper: number, people: number[][], ride: boolean,
  path: number[][], status: number,
}
type Clear = (x:number,z:number,X:number,Z:number,r:number)=>boolean

// A legacy snapshot may have moved the actors without moving the case.
// Leave a detached case where it was saved until approached or recovered.
// Allow a same-frame bike mount (2.6 m boarding range + hand offset).
export function separated(p:State) {
  const [x,z]=p.helper<0 ? [p.x,p.z] : p.people[p.helper]
  const limit=p.helper>=0 ? 2.2 : p.ride ? 4 : 1.5
  return Math.hypot(p.lx-x,p.lz-z)>limit
}

// A helper's recorded point is a breadcrumb, up to 94 cm from its visible
// position. A handoff must not pull a remote or walled-off case into reach.
export function caseReady(p:State, clear:Clear) {
  const distance = Math.hypot(p.lx-p.x,p.lz-p.z)
  if(p.helper<0) return distance<=1.25 && clear(p.x,p.z,p.lx,p.lz,.10)
  const [x,z]=p.people[p.helper]
  return distance<=4 && Math.hypot(x-p.lx,z-p.lz)<=2.2 && clear(x,z,p.lx,p.lz,.10)
}

export function transfer(p:State, index:number, returning:boolean) {
  if(p.ride || (returning ? p.status!==1 || p.helper!==index : p.status!==0 || p.helper!==-1))
    return false
  p.helper=returning ? -1 : index
  p.status=returning ? 2 : 1
  p.path=returning ? [] : [[p.x,p.z]]
  return true
}

// Core fields and the optional extension are in one localStorage value.
// A legacy/corrupt extension cannot confer ownership or resume an animation.
export function readArrival(raw:unknown) {
  const data=raw as {version:number,transferId:number,parked:boolean, grounded?:boolean}
  if(data?.version===1 && Number.isSafeInteger(data.transferId) &&
    data.transferId>=0 && data.transferId<Number.MAX_SAFE_INTEGER && typeof data.parked==='boolean')
    return {transferId:data.transferId, parked:data.parked, grounded:data.grounded===true}
  return {transferId:0, parked:false, grounded:false}
}
