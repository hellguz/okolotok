import type { Node } from 'three/webgpu'
import { float, texture } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { shelterReach } from './shelter-size'

/** What the shelter map knows about a place: in red the height below which it is covered, in the other three the ways of cars, see way-map.ts */
export function readShelter({ environment, place }: { environment: Environment; place: Node<'vec3'> }): Node<'vec4'> {
  return texture(environment.cover.shelter.texture, place.xz.add(shelterReach).div(shelterReach * 2)).level(float(0))
}
