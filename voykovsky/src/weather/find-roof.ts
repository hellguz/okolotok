import type { Node } from 'three/webgpu'
import { float, texture } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { shelterBase, shelterReach } from './shelter-size'

/** Height of the highest thing at a place, whole canopies and balconies too, which the map of the snow draws narrower; trees are left out */
export function findRoof({ environment, place }: { environment: Environment; place: Node<'vec3'> }) {
  return texture(environment.cover.roofs.texture, place.xz.add(shelterReach).div(shelterReach * 2)).level(float(0)).r.sub(shelterBase)
}
