import type { Point2 } from '../world/area'

/** Middle (x, z) and radius of a place that is built */
export type Circle = [number, number, number]

/** True when a point, line or closed outline touches one of the circles; everything is near without circles */
export function isNear({ circles, points, isClosed = false, margin = 0 }: { circles: Circle[] | undefined; points: Point2[]; isClosed?: boolean; margin?: number }) {
  if (!circles) return true
  return circles.some(([x, z, radius]) => {
    const middle: Point2 = [x, z]
    if (isClosed && isInside({ point: middle, outline: points })) return true
    return points.some((from, i) => {
      const to = points[i + 1] ?? (isClosed ? points[0] : from)
      return distanceTo({ point: middle, from, to }) <= radius + margin
    })
  })
}

function distanceTo({ point, from, to }: { point: Point2; from: Point2; to: Point2 }) {
  const [x, z] = [to[0] - from[0], to[1] - from[1]]
  const t = Math.min(Math.max(((point[0] - from[0]) * x + (point[1] - from[1]) * z) / (x * x + z * z || 1), 0), 1)
  return Math.hypot(point[0] - from[0] - x * t, point[1] - from[1] - z * t)
}

function isInside({ point: [x, z], outline }: { point: Point2; outline: Point2[] }) {
  return outline.reduce((inside, [ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length]
    return az > z !== bz > z && x < ax + ((z - az) / (bz - az)) * (bx - ax) ? !inside : inside
  }, false)
}
