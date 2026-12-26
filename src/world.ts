export * from './scene/engine'
export * from './scene/props'
export * from './scene/site'
import {gate,world} from './scene/engine'
import {streets} from './scene/streets'
import {gateSolids} from './scene/site'
import {streamCampus} from './scene/campus'
export async function architecture(){
 gateSolids()
 streets()
 const updateCampus=streamCampus()
 world.add(await gate)
 return updateCampus
}
