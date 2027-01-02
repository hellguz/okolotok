import type { Node } from 'three/webgpu'
import { float, mix, step, texture, vec2 } from 'three/tsl'
import type { CrownMap } from './crown-map'
import { crownBottom, crownRange, crownReach } from './crown-size'

/** Share of the fine rain that still falls at a place, less under dense leaves, and in y how densely crowns above cover it; reads one picture */
export function readCrowns({ crowns, place }: { crowns: CrownMap; place: Node<'vec3'> }) {
  const found = texture(crowns.texture, place.xz.add(crownReach).div(crownReach * 2)).level(float(0)).toVar()
  const isBelow = step(place.y, found.g.mul(crownRange).add(crownBottom))
  // full leaves let more through
  const covered = found.r.mul(isBelow).toVar()
  return vec2(covered.mul(mix(float(1), float(0.75), crowns.filled)).oneMinus(), covered)
}
