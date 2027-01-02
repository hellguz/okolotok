import { NumberList } from '../geometry/number-list'
import { isNarrowTop } from './is-narrow-top'

/** Numbers of one top: its four corners */
export const topSize = 12

/** 1 for every triangle that is the first half of a quad as builders make them: four corners in a row, and two triangles that both begin with the first. Ask before corners are welded, as their numbers no longer tell afterwards */
export function markQuads(triangles: Uint32Array) {
  const quads = new Uint8Array(triangles.length / 3)
  for (let i = 0; i + 5 < triangles.length; i += 3) {
    const start = triangles[i]
    if (triangles[i + 1] === start + 1 && triangles[i + 3] === start && triangles[i + 5] === start + 3) quads[i / 3] = 1
  }
  return quads
}

/** The corners of all narrow level tops among the marked quads of the first count indices, in their order: what the snow on ledges needs of a shape (weather/snow-caps.ts), so that the page need not keep and search all its corners. The corners of a quad are the four that follow its first one, as the snow has always read them; isWelded tells that they no longer follow each other, and the triangles name them */
export function findNarrowTops({ positions, index, quads, count, isWelded }: { positions: Float32Array; index: Uint32Array; quads: Uint8Array; count: number; isWelded: boolean }) {
  const tops = new NumberList((size) => new Float32Array(size))
  for (let i = 0; i + 5 < count; i += 3) {
    if (!quads[i / 3]) continue
    const a = index[i] * 3
    const [b, c, d] = isWelded ? [index[i + 1] * 3, index[i + 2] * 3, index[i + 5] * 3] : [a + 3, a + 6, a + 9]
    i += 3
    if (!isNarrowTop(positions[a], positions[a + 1], positions[a + 2], positions[b], positions[b + 1], positions[b + 2], positions[c], positions[c + 1], positions[c + 2], positions[d], positions[d + 1], positions[d + 2])) continue
    const at = tops.extend(topSize)
    for (let k = 0; k < 3; k++) {
      tops.values[at + k] = positions[a + k]
      tops.values[at + 3 + k] = positions[b + k]
      tops.values[at + 6 + k] = positions[c + k]
      tops.values[at + 9 + k] = positions[d + k]
    }
  }
  return tops.toArray()
}
