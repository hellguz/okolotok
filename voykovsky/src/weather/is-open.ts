import type { Node } from 'three/webgpu'
import { smoothstep } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { readShelter } from './read-shelter'
import { shelterBase } from './shelter-size'

/** 1 where snow and rain reach a place, 0 under roofs, bridges and cars; reads one picture, or takes what readShelter() found there */
export function isOpen({ environment, place, found = readShelter({ environment, place }) }: { environment: Environment; place: Node<'vec3'>; found?: Node<'vec4'> }) {
  return smoothstep(-0.95, -0.4, place.y.sub(found.r.sub(shelterBase)))
}
