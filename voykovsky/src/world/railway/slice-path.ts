import type { Vector3 } from 'three/webgpu'

/** Part of a path between two distances from its start */
export function slicePath({ path, from, to }: { path: Vector3[]; from: number; to: number }) {
  const found: Vector3[] = []
  let distance = 0
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]]
    const length = a.distanceTo(b)
    const [start, end] = [Math.max(from - distance, 0), Math.min(to - distance, length)]
    if (end - start > 0.001) {
      if (found.length === 0) found.push(a.clone().lerp(b, start / length))
      found.push(a.clone().lerp(b, end / length))
    }
    distance += length
  }
  return found
}
