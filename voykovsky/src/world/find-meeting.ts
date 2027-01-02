import type { Point2 } from './area'

/** A strip of ground that begins at a point: its direction, length and half its width in metres */
export interface Straight { end: Point2; way: Point2; reach: number; half: number }

/** Metres along a strip up to a thing that stands on it, or its whole length where the thing stands elsewhere */
export function findMeeting({ straight: { end, way, reach, half }, x, z, radius }: { straight: Straight; x: number; z: number; radius: number }) {
  const [east, south] = [x - end[0], z - end[1]]
  const along = east * way[0] + south * way[1]
  return along > 0 && along < reach && Math.abs(south * way[0] - east * way[1]) < half + radius ? along : reach
}
