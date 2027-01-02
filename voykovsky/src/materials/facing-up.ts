import type { Node } from 'three/webgpu'
import { cameraPosition, normalWorldGeometry, positionWorld, sign } from 'three/tsl'

/** How far the side of a face that is in view looks up, from -1 to 1. Thin things and kerbs show both sides, and some were built upside down */
export function facingUp(): Node<'float'> {
  return normalWorldGeometry.y.mul(sign(normalWorldGeometry.dot(cameraPosition.sub(positionWorld))))
}
