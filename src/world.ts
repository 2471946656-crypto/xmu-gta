export * from './scene/engine'
export * from './scene/props'
export * from './scene/site'
import {gate,world} from './scene/engine'
import {streets} from './scene/streets'
import {gateSolids} from './scene/site'
export async function architecture(){
 gateSolids()
 streets()
 world.add(await gate)
}
