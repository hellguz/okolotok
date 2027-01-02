import type { Ledge } from './find-ledges'

/** Leaves out tops that were found twice, such as doorsteps and canopies that a shop and its house both build: two heaps in one place only cost triangles */
export function leaveOutTwins(ledges: Ledge[]): Ledge[] {
  return [...new Map(ledges.map((ledge) => [findKey(ledge), ledge])).values()]
}

/** The corners in centimetres */
function findKey(ledge: Ledge) {
  return ledge.map(({ x, y, z }) => `${Math.round(x * 100)},${Math.round(y * 100)},${Math.round(z * 100)}`).join(' ')
}
