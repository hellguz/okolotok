import type { Point2 } from './area'

/** Whether a point lies within a closed outline */
export function isInside([x, z]: Point2, points: Point2[]) {
  let inside = false
  points.forEach(([ax, az], i) => {
    const [bx, bz] = points[(i + 1) % points.length]
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside
  })
  return inside
}
