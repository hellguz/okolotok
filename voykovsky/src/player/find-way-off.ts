import type { Point2 } from '../world/area'

/** Something with a height that walkers cannot enter: its middle, the direction of its length in radians from east to south, half its length and width */
export interface SolidBox { x: number; y: number; z: number; heading: number; halfLength: number; halfWidth: number }

/** How to get out of a box: metres still to go, and the direction of the shortest way */
export interface WayOff { metres: number; x: number; z: number }

/** The way out of a box for somebody who has to stay some metres away from it; undefined for those who do */
export function findWayOff({ box: { x, z, heading, halfLength, halfWidth }, spot, margin }: { box: SolidBox; spot: Point2; margin: number }): WayOff | undefined {
  const [east, south] = [spot[0] - x, spot[1] - z]
  const reach = halfLength + halfWidth + margin
  if (east * east + south * south > reach * reach) return undefined
  const [cos, sin] = [Math.cos(heading), Math.sin(heading)]
  const [along, across] = [east * cos + south * sin, south * cos - east * sin]
  // beyond the ends and beside the long sides, below zero inside
  const [ahead, aside] = [Math.abs(along) - halfLength, Math.abs(across) - halfWidth]
  if (ahead >= margin || aside >= margin) return undefined
  const [forward, right] = [Math.sign(along) || 1, Math.sign(across) || 1]
  const isAtCorner = ahead > 0 && aside > 0
  const away = isAtCorner ? Math.hypot(ahead, aside) : Math.max(ahead, aside)
  if (away >= margin) return undefined
  const u = isAtCorner ? (ahead / away) * forward : ahead > aside ? forward : 0
  const v = isAtCorner ? (aside / away) * right : ahead > aside ? 0 : right
  return { metres: margin - away, x: u * cos - v * sin, z: u * sin + v * cos }
}
