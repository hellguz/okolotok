import { Vector3 } from 'three/webgpu'
import type { CapBuffers } from './cap-buffers'
import { findUnevenness } from './find-unevenness'
import type { LedgeSnow } from './ledge-snow'
import type { HeapLine, HeapShape } from './pick-heap-shape'

/** Most of the width of a top that its round edge takes on one side */
const widest = 0.4
/** Metres per metre of snow by which the edge is rounder at a corner than along a side */
const cornered = 0.2
/** How uneven heaps are, as a share of their height */
const lumps = 0.22
const [along, aside, right, out, place, normal] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()]

/** Snow on a narrow top as a round heap; only its normals and the few lines of its shape make it round */
export function addLedgeHeap({ snow: { ledge, metres, wall }, shape: { lines, columns, indices }, first, at, lift, buffers }: { snow: LedgeSnow; shape: HeapShape; first: number; at: number; lift: number; buffers: CapBuffers }) {
  const { positions, normals, caps, soil, unrolled } = buffers
  const [corner, next, , last] = ledge
  along.subVectors(next, corner)
  aside.subVectors(last, corner)
  const [length, width] = [along.length(), aside.length()]
  right.copy(along).divideScalar(length)
  out.copy(aside).divideScalar(-width)
  lines.forEach((line, r) => columns.forEach((column, k) => {
    const v = first + r * columns.length + k
    // the sky counts at the corners, the rest is a way from there
    const from = ledge[line.isFar ? (column.isFar ? 2 : 3) : column.isFar ? 1 : 0]
    const inset = Math.max(0.5 - Math.max(line.rise, column.rise), 0) * 2 * cornered
    const forth = -findInset({ line, inset, metres, size: width }) * (line.isFar ? -1 : 1)
    const across = findInset({ line: column, inset, metres, size: length }) * (column.isFar ? -1 : 1)
    place.copy(from).addScaledVector(out, forth).addScaledVector(right, across)
    const share = line.rise * column.rise
    const up = share * metres * (1 + (findUnevenness({ x: place.x * 1.7 + place.y, z: place.z * 1.7 }) - 0.9) * lumps)
    from.toArray(positions, v * 3)
    caps.set([(place.x - from.x) / lift, (place.z - from.z) / lift, (place.y - from.y + up) / lift, wall ?? 0], v * 4)
    soil.set([0, Math.min(share, 1), 0], v * 3)
    normal.set(0, line.up * column.up, 0).addScaledVector(out, line.isFar ? -line.lean : line.lean).addScaledVector(right, column.isFar ? column.lean : -column.lean)
    unrolled.set([place.x + place.y * 0.7 + normal.x * (1 - share) * metres, place.z + place.y * 0.7 + normal.z * (1 - share) * metres], v * 2)
    normal.normalize().toArray(normals, v * 3)
  }))
  for (let i = 0; i < indices.length; i++) buffers.indices[at + i] = first + indices[i]
}

/** Metres from the side of a top to a line of its heap */
function findInset({ line: { inward }, inset, metres, size }: { line: HeapLine; inset: number; metres: number; size: number }) {
  return Math.min((inward + inset) * metres, size * widest)
}
