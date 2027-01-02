import type { Node } from 'three/webgpu'
import { max } from 'three/tsl'

/** Turn a normal until its cosine with a direction is about the least wanted */
export function leanTowards({ normal, direction, least }: { normal: Node<'vec3'>; direction: Node<'vec3'>; least: Node<'float'> }) {
  return normal.add(direction.mul(max(least.sub(normal.dot(direction)), 0))).normalize()
}
