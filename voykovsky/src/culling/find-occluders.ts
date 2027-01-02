import type { Point2 } from '../world/area'
import { along, findArea, shift, type Line } from './lines'
import type { Block, Town } from './town'

/** Upright sheet that stands inside a house and closes everything below its top */
export interface Occluder { ax: number; az: number; bx: number; bz: number; top: number }

/** Metres between tried places along a wall, and how exactly its ends are found */
const [sampleStep, exactness] = [0.5, 0.01]
/** How far a sheet may go on into the house next door */
const extension = 8
/** Length of the pieces that close the corners between two sheets */
const cornerLeg = 4
const around = Array.from({ length: 12 }, (_, i): Point2 => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)])

/** Finds sheets so far inside the houses that what they hide stays hidden when the eye moves by up to margin metres (Wonka et al. 2000) */
export function findOccluders({ town, margin }: { town: Town; margin: number }) {
  return town.solids.flatMap((solid) => {
    const { points } = solid
    const by = margin * Math.sign(findArea(points))
    const lines = points.map((from, i) => ({ from, to: points[(i + 1) % points.length] })).filter((line) => lengthOf(line) > 0.05).map((line) => shift({ ...line, by }))
    const corners = lines.map(({ from, to }, i) => {
      const next = lines[(i + 1) % lines.length]
      return { from: along({ from: to, to: from, metres: cornerLeg }), to: along({ ...next, metres: cornerLeg }) }
    })
    return [...lines.map(lengthen), ...corners].flatMap((line) => findSheets({ line, town, solid, margin }))
  })
}

/** Keeps the parts of a line around which everything within the margin is solid up to the top */
function findSheets({ line, town, solid, margin }: { line: Line; town: Town; solid: Block; margin: number }) {
  const length = lengthOf(line)
  if (length < 0.2) return []
  const { from: [ax, az], to: [bx, bz] } = line
  const nearby = town.cut({ west: Math.min(ax, bx) - margin, east: Math.max(ax, bx) + margin, north: Math.min(az, bz) - margin, south: Math.max(az, bz) + margin })
  const isGood = (metres: number) => isSolid({ town: nearby, point: along({ ...line, metres }), top: solid.top - 0.01, margin })
  const steps = Math.ceil(length / sampleStep)
  const sheets: Occluder[] = []
  let start: number | undefined
  let last = 0
  for (let i = 0; i <= steps; i++) {
    const metres = (length * i) / steps
    const isIn = isGood(metres)
    if (isIn && start === undefined) start = i === 0 ? 0 : findEnd({ good: metres, bad: last, isGood })
    if (start !== undefined && (!isIn || i === steps)) {
      const end = isIn ? metres : findEnd({ good: last, bad: metres, isGood })
      const [a, b] = [along({ ...line, metres: start }), along({ ...line, metres: end })]
      if (end - start > 0.3) sheets.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], top: solid.top - margin })
      start = undefined
    }
    last = metres
  }
  return sheets
}

function findEnd({ good, bad, isGood }: { good: number; bad: number; isGood: (metres: number) => boolean }) {
  while (Math.abs(good - bad) > exactness) {
    const middle = (good + bad) / 2
    if (isGood(middle)) good = middle
    else bad = middle
  }
  return good
}

/** True when everything within the margin around a point is inside a house, a hair less so that walls themselves count */
function isSolid({ town, point: [x, z], top, margin }: { town: Town; point: Point2; top: number; margin: number }) {
  const reach = margin - 0.02
  return town.isBuilt({ x, z, top }) && around.every(([cos, sin]) => town.isBuilt({ x: x + cos * reach, z: z + sin * reach, top }))
}

function lengthOf({ from, to }: Line) {
  return Math.hypot(to[0] - from[0], to[1] - from[1])
}

function lengthen({ from, to }: Line): Line {
  const length = lengthOf({ from, to })
  return { from: along({ from, to, metres: -extension }), to: along({ from, to, metres: length + extension }) }
}
