import type { Node } from 'three/webgpu'
import { cameraProjectionMatrix, cameraViewMatrix, screenSize, vec4 } from 'three/tsl'

/** Metres that one pixel of the picture covers at a place in the world */
export function findPixelSize(place: Node<'vec3'>) {
  const depth = cameraViewMatrix.mul(vec4(place, 1)).z.negate().max(0.05)
  return depth.mul(2).div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y))
}
