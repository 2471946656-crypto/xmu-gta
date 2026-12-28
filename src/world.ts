export * from './scene/engine'
export * from './scene/props'
export * from './scene/site'
import {prepare,loader,world} from './scene/engine'
import {streets} from './scene/streets'
import {gateSolids,entrySolids} from './scene/site'
import {streamCampus} from './scene/campus'
export const gate=loader.loadAsync('/Gate.glb').then(g=>prepare(g.scene))
export const entry=loader.loadAsync('/Entry.glb').then(g=>prepare(g.scene))
export async function architecture(){
 gateSolids()
 entrySolids()
 streets()
 const updateCampus=streamCampus()
 const [gateScene,entryScene]=await Promise.all([gate,entry])
 world.add(gateScene,entryScene)
 return updateCampus
}
