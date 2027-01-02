import type { InstancedBufferAttribute } from 'three/webgpu'

/** Send only the first numbers of an attribute to the graphics chip */
export function uploadStart(attribute: InstancedBufferAttribute, length: number) {
  attribute.clearUpdateRanges()
  attribute.addUpdateRange(0, length)
  attribute.needsUpdate = true
}
