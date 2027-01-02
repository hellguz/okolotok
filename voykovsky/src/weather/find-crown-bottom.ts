import type { Node } from 'three/webgpu'
import { float, texture } from 'three/tsl'
import type { CrownMap } from './crown-map'
import { crownBottom, crownRange, crownReach } from './crown-size'

/** Height of the lowest branches above a place, for places under a tree only */
export function findCrownBottom({ crowns, place }: { crowns: CrownMap; place: Node<'vec3'> }) {
  return texture(crowns.texture, place.xz.add(crownReach).div(crownReach * 2)).level(float(0)).g.mul(crownRange).add(crownBottom)
}
