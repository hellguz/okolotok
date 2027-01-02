import parts from 'place-parts'
import { along, findArea, shift, type Line } from '../culling/lines'
import type { Area, Building, Passage, Point2 } from './area'
import { facadeStyles } from './facade-styles'
import { findPassageCorners } from './find-passage-corners'
import { groundHeight } from './ground-height'
import { addVillageBody } from './village/add-village-body'

/** Outline of one house without its open loggias, and the heights its body reaches */
export interface HouseBody { points: Point2[]; bottom: number; top: number }

/** Behind all window recesses, so that no light gets into them from inside the house */
const coreDepth = 0.45
/** Depth of loggias and of the open ground floor of the cinema, see add-loggia.ts and add-cinema-front.ts */
const [loggiaDepth, cinemaDepth] = [1.75, 3]
const { tramPavilion, cinema } = parts.houses ?? {}

/**
 * Closed bodies of all houses with very few triangles, which only throw shadows: one along the walls and a core behind the
 * windows. Without them light falls in through the gaps around the panes and out again on the other side.
 */
export function createHouseBodies({ area }: { area: Area }) {
  const triangles: number[] = []
  const bodies: HouseBody[] = []
  area.buildings.forEach((building, index) => {
    if (area.street.replaced.includes(index) || building.id === tramPavilion) return
    if (building.village) {
      const { points } = building.rings[0]
      const bottom = Math.min(...points.map(([x, z]) => groundHeight({ area, x, z }))) - 1
      const parts = addVillageBody({ triangles, building, village: building.village, bottom })
      bodies.push(...parts.map(({ corners, eaves }) => ({ points: corners, bottom, top: eaves })))
      return
    }
    const passages = area.passages.filter((passage) => passage.building === index)
    building.rings.forEach((_, ring) => {
      const body = measureBody({ area, building, ring })
      bodies.push(body)
      addWalls({ triangles, body, gaps: passages.length && body.points === building.rings[ring].points ? passages.flatMap((passage) => findGaps({ area, passage, ring })) : [] })
      const core = passages.length ? undefined : inset({ building, ring, by: coreDepth })
      if (!core) return
      const inner = { points: core, bottom: body.bottom, top: body.top - coreDepth }
      addWalls({ triangles, body: inner, gaps: [] })
    })
    addRoof({ triangles, building })
    for (const passage of passages) addTunnel({ triangles, area, passage })
  })
  return { positions: new Float32Array(triangles), bodies }
}

/** Heights of wall top and roof as in create-buildings.ts */
function findTop({ groundTop, height, style, design, town }: Building) {
  if (town) return groundTop + height
  return Math.max(groundTop + height, groundTop + (design.proportions?.plinth ?? facadeStyles[style].plinth) + 2.2)
}

function findRoofLift({ levels, hipped, design, town }: Building) {
  if (town) return 0
  if (levels > 2) return 0.33
  return hipped || design.cornice?.isEaves ? 0.13 : 0.3
}

function measureBody({ area, building, ring }: { area: Area; building: Building; ring: number }): HouseBody {
  const { points } = building.rings[ring]
  const bottom = Math.min(...points.map(([x, z]) => groundHeight({ area, x, z }))) - 1
  const hasRecess = points.some((_, edge) => findRecess({ building, ring, edge }) > 0)
  return { points: hasRecess ? inset({ building, ring, by: 0 }) ?? points : points, bottom, top: findTop(building) + findRoofLift(building) }
}

function findRecess({ building, ring, edge }: { building: Building; ring: number; edge: number }) {
  if (building.id === cinema?.id && edge === cinema.frontEdge) return cinemaDepth
  return building.sides[building.rings[ring].side?.[edge] ?? -1]?.loggia ? loggiaDepth : 0
}

/** Outline moved inwards, further where a loggia is open; undefined when the house is too narrow for that */
function inset({ building, ring, by }: { building: Building; ring: number; by: number }): Point2[] | undefined {
  const { points } = building.rings[ring]
  const area = findArea(points)
  const lines = points.map((from, edge) => {
    const line = { from, to: points[(edge + 1) % points.length] }
    return lengthOf(line) < 0.05 ? undefined : shift({ ...line, by: (by + findRecess({ building, ring, edge })) * Math.sign(area) })
  }).filter((line) => line !== undefined)
  const moved = lines.flatMap((line, i) => join(line, lines[(i + 1) % lines.length]))
  return isSimple(moved) && findArea(moved) * Math.sign(area) > 0 ? moved : undefined
}

/** Corner of two moved walls; walls in one direction keep the step between them */
function join(a: Line, b: Line): Point2[] {
  const [ux, uz, vx, vz] = [a.to[0] - a.from[0], a.to[1] - a.from[1], b.to[0] - b.from[0], b.to[1] - b.from[1]]
  const cross = ux * vz - uz * vx
  if (Math.abs(cross) < 0.2 * lengthOf(a) * lengthOf(b)) return [a.to, b.from]
  const t = ((b.from[0] - a.from[0]) * vz - (b.from[1] - a.from[1]) * vx) / cross
  return [[a.from[0] + ux * t, a.from[1] + uz * t]]
}

function isSimple(points: Point2[]) {
  return points.every((a, i) => points.every((c, k) => {
    const isNeighbour = Math.abs(i - k) < 2 || Math.abs(i - k) === points.length - 1
    return isNeighbour || !crosses(a, points[(i + 1) % points.length], c, points[(k + 1) % points.length])
  }))
}

function crosses(a: Point2, b: Point2, c: Point2, d: Point2) {
  return side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0
}

function side([ax, az]: Point2, [bx, bz]: Point2, [x, z]: Point2) {
  return (bx - ax) * (z - az) - (bz - az) * (x - ax)
}

/** Part of a wall that a way through the house leaves open, up to a height */
interface Gap { edge: number; at: number[]; top: number }

function findGaps({ area, passage, ring }: { area: Area; passage: Passage; ring: number }): Gap[] {
  const corners = findPassageCorners({ area, passage })
  return passage.ends.flatMap((end, i) => {
    if (end.ring !== ring) return []
    const heights = [corners[i * 2], corners[i * 2 + 1]].map(([x, z]) => groundHeight({ area, x, z }))
    return [{ edge: end.edge, at: end.at.toSorted((a, b) => a - b), top: Math.min(...heights) + passage.height }]
  })
}

/** Upright walls around an outline; lid and floor are left out, see addRoof */
function addWalls({ triangles, body: { points, bottom, top }, gaps }: { triangles: number[]; body: HouseBody; gaps: Gap[] }) {
  points.forEach((from, edge) => {
    const line = { from, to: points[(edge + 1) % points.length] }
    const length = lengthOf(line)
    if (length < 0.01) return
    let start = 0
    for (const { at, top: opening } of gaps.filter((gap) => gap.edge === edge).sort((a, b) => a.at[0] - b.at[0])) {
      addWall({ triangles, line, from: start, to: at[0], bottom, top })
      addWall({ triangles, line, from: at[0], to: at[1], bottom: opening, top })
      start = at[1]
    }
    addWall({ triangles, line, from: start, to: length, bottom, top })
  })
}

/** The outlines run the way that makes these quads face outwards */
function addWall({ triangles, line, from, to, bottom, top }: { triangles: number[]; line: Line; from: number; to: number; bottom: number; top: number }) {
  if (to - from < 0.01) return
  const [a, b] = [along({ ...line, metres: from }), along({ ...line, metres: to })]
  addQuad({ triangles, corners: [[b[0], bottom, b[1]], [a[0], bottom, a[1]], [a[0], top, a[1]], [b[0], top, b[1]]] })
}

/** Roofs matter only where they fall away from a low sun, but then they close the house from above */
function addRoof({ triangles, building }: { triangles: number[]; building: Building }) {
  const top = findTop(building) + findRoofLift(building)
  const { roof } = building
  for (let i = 0; i < roof.length; i += 9) {
    for (const k of [0, 6, 3]) triangles.push(roof[i + k], top + roof[i + k + 1], roof[i + k + 2])
  }
}

/** Inner sides and ceiling of a way through, as in add-passage.ts */
function addTunnel({ triangles, area, passage }: { triangles: number[]; area: Area; passage: Passage }) {
  const corners = findPassageCorners({ area, passage }).map(([x, z]) => ({ x, z, ground: groundHeight({ area, x, z }) }))
  addQuad({ triangles, corners: corners.map(({ x, z, ground }) => [x, ground + passage.height, z]) })
  for (const i of [1, 3]) {
    const [from, to] = [corners[i], corners[(i + 1) % 4]]
    addQuad({ triangles, corners: [[from.x, from.ground - 1, from.z], [to.x, to.ground - 1, to.z], [to.x, to.ground + passage.height, to.z], [from.x, from.ground + passage.height, from.z]] })
  }
}

function addQuad({ triangles, corners: [a, b, c, d] }: { triangles: number[]; corners: number[][] }) {
  triangles.push(...a, ...b, ...c, ...a, ...c, ...d)
}

function lengthOf({ from, to }: Line) {
  return Math.hypot(to[0] - from[0], to[1] - from[1])
}
