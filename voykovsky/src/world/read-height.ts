import type { DataTexture, Node } from 'three/webgpu'
import { float, texture, vec2 } from 'three/tsl'
import type { Area } from './area'
import { heightStep } from './create-height-texture'

/** Height of the ground at a place, out of createHeightTexture() */
export function readHeight({ map, area, place }: { map: DataTexture; area: Area; place: Node<'vec2'> }): Node<'float'> {
  const at = place.add(vec2(area.halfX, area.halfZ)).div(heightStep).add(0.5).div(vec2(map.image.width, map.image.height))
  const height = texture(map, at).level(float(0))
  return height.r.add(height.g)
}
