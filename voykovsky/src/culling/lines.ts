import type { Point2 } from '../world/area'

export interface Line { from: Point2; to: Point2 }

/** Point on a line at a distance from its start */
export function along({ from, to, metres }: Line & { metres: number }): Point2 {
  const share = metres / Math.hypot(to[0] - from[0], to[1] - from[1])
  return [from[0] + (to[0] - from[0]) * share, from[1] + (to[1] - from[1]) * share]
}

/** Moves a line sideways; positive numbers move the edges of an outline inwards when findArea is positive */
export function shift({ from, to, by }: Line & { by: number }): Line {
  const length = Math.hypot(to[0] - from[0], to[1] - from[1])
  const [x, z] = [(-(to[1] - from[1]) / length) * by, ((to[0] - from[0]) / length) * by]
  return { from: [from[0] + x, from[1] + z], to: [to[0] + x, to[1] + z] }
}

/** Twice the area, with a sign that tells the direction of the outline */
export function findArea(points: Point2[]) {
  return points.reduce((sum, [x, z], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * z, 0)
}
