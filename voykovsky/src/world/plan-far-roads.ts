import type { Area, Beyond, Point2 } from './area'
import { findMeeting, type Straight } from './find-meeting'

/** A road beyond the mapped area. Busy is 0 for yards, 1 for streets and 2 for the avenue; fades are the metres over which its first and its last end run out, 0 where they meet something. Guessed are the straight pieces past the end of the map */
export interface FarRoad { width: number; points: Point2[]; busy: number; lanes: number; isTwoWay: boolean; fades: [number, number]; guessed: Straight[] }

interface End { more: Point2[]; fade: number; guessed: Straight[] }

/** Roads at least this wide run on through everything, those below the other width are ways in yards */
const [wide, narrow] = [14, 5]
/** Width of a lane, as in the mapped area */
const laneWidth = 3.4
/** Metres by which roads reach into the mapped area, so that oblique ones have no gap at its edge; the material hides that piece */
const overlap = 14
/** Metres that wide roads and streets run on past the end of the map, those between two points, and the shortest street that does so */
const further = { avenue: 1500, street: 420, step: 14, shortest: 60 }
/** Metres kept free beside a road that runs on, and over which the ends of long roads and of ways in yards run out */
const [beside, fading, yardFading] = [1.5, 60, 6]

/** The mapped roads beyond the area, longer on both sides: a little into it, and on into the haze where the map ends but the road does not. How they run there is a guess: straight on, streets only up to the next tree, house or road */
export function planFarRoads(area: Area): FarRoad[] {
  const known = planned.get(area)
  if (known) return known
  const roads = area.beyond.roads.map((road): FarRoad => {
    const { width, points } = road
    const [first, last] = [points[0], points[points.length - 1]]
    // the avenue runs from north to south, the other wide street from west to east
    const isAvenue = width >= wide && Math.abs(first[1] - last[1]) > Math.abs(first[0] - last[0])
    const [head, tail] = [[...points].reverse(), points].map((line) => runOn({ area, line, road }))
    return {
      width,
      points: [...head.more.reverse(), ...points, ...tail.more],
      busy: width < narrow ? 0 : isAvenue ? 2 : 1,
      lanes: Math.round(width / laneWidth),
      isTwoWay: width >= narrow && !isAvenue,
      fades: [head.fade, tail.fade],
      guessed: [...head.guessed, ...tail.guessed],
    }
  })
  planned.set(area, roads)
  return roads
}

const planned = new WeakMap<Area, FarRoad[]>()

/** What follows the last point of a line */
function runOn({ area, line, road }: { area: Area; line: Point2[]; road: Beyond['roads'][number] }): End {
  const { width } = road
  const end = line[line.length - 1]
  const from = line[Math.max(line.length - 3, 0)]
  const length = Math.hypot(end[0] - from[0], end[1] - from[1])
  if (length === 0) return { more: [], fade: 0, guessed: [] }
  const way: Point2 = [(end[0] - from[0]) / length, (end[1] - from[1]) / length]
  if (isAtEdge({ area, point: end })) return { more: [goOn({ end, way, by: overlap })], fade: 0, guessed: [] }
  if (meetsRoad({ area, road, end })) return { more: [], fade: 0, guessed: [] }
  // a short wide piece in a town must not run back through the houses and across the mapped area
  if (width >= wide && end[0] * way[0] + end[1] * way[1] < 0) return { more: [], fade: fading, guessed: [] }
  if (width < narrow || Math.hypot(end[0] - line[0][0], end[1] - line[0][1]) < further.shortest) return { more: [], fade: yardFading, guessed: [] }
  const reach = width >= wide ? further.avenue : findFree({ area, end, way, width })
  if (reach < fading) return { more: [], fade: fading, guessed: [] }
  const count = Math.ceil(reach / further.step)
  return { more: Array.from({ length: count }, (_, i) => goOn({ end, way, by: (reach * (i + 1)) / count })), fade: fading, guessed: [{ end, way, reach, half: width / 2 + beside }] }
}

function goOn({ end, way, by }: { end: Point2; way: Point2; by: number }): Point2 {
  return [end[0] + way[0] * by, end[1] + way[1] * by]
}

function isAtEdge({ area, point: [x, z] }: { area: Area; point: Point2 }) {
  return Math.max(Math.abs(x) - area.halfX, Math.abs(z) - area.halfZ) < 0.5
}

/** Wide roads only end where the next piece begins; streets also where they come to another road */
function meetsRoad({ area, road, end: [x, z] }: { area: Area; road: Beyond['roads'][number]; end: Point2 }) {
  return area.beyond.roads.some((other) => {
    if (other === road) return false
    const isWide = road.width >= wide
    const near = isWide ? 1 : (road.width + other.width) / 2 + 4
    const points = isWide ? [other.points[0], other.points[other.points.length - 1]] : other.points
    return points.some((point) => (point[0] - x) ** 2 + (point[1] - z) ** 2 < near ** 2)
  })
}

/** Metres past the end of a street that are free of trees, houses and other roads */
function findFree({ area: { beyond: { trees, blocks, roads } }, end, way, width }: { area: Area; end: Point2; way: Point2; width: number }) {
  const straight = { end, way, reach: further.street, half: width / 2 + beside }
  for (const [x, z] of trees) straight.reach = findMeeting({ straight, x, z, radius: 0 })
  for (const { points } of blocks) for (const [x, z] of points) straight.reach = findMeeting({ straight, x, z, radius: 6 })
  for (const road of roads) for (const [x, z] of road.points) straight.reach = findMeeting({ straight, x, z, radius: road.width / 2 })
  return straight.reach
}
