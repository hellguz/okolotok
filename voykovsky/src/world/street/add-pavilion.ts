import { Color, Vector3 } from 'three/webgpu'
import type { StreetSign } from '../../materials/street-sign-places'
import { groundHeight } from '../ground-height'
import type { Area, Pavilion, Point2 } from '../area'
import { Spot } from './spot'
import type { StreetParts } from './street-parts'

const granite = new Color('#8d8a86')
const grey = new Color('#a7acae')
const frame = new Color('#4a5157')
const glass = new Color('#1c252c')
const soffit = new Color('#c9cccb')
const red = new Color('#d3202a')
const yellow = new Color('#d9b12c')
const rail = new Color('#b9bdbe')
const light = new Color('#f4f6f6')
const doorGlass = new Color('#7f9096')
const bronze = new Color('#6f655c')
const doorPost = new Color('#35322f')
const disc = new Color('#f2cf1d')
const green = new Color('#3fae49')
const board = new Color('#a9adad')
const plinthTop = 0.8
/** Doors in a portal of light metal; the wall of the portal stands out in front of them */
const [doorTop, lintelTop, reveal] = [2.25, 2.5, 0.32]
const [outerPillar, middlePillar, leafWidth] = [0.42, 0.32, 0.85]
const wallTop = 3.25
const edgeLow = 3.55
const edgeHigh = 3.85
const [overhang, porch] = [0.7, 1.9]
/** Right half of the metro letter in convex pieces: foot, outer leg, arm to the middle; half widths to the right, heights up */
const letterHalf: [number, number][][] = [
  [[0.27, 0], [1, 0], [1, 0.14], [0.27, 0.14]],
  [[0.37, 0.14], [0.85, 0.14], [0.4, 1], [0.25, 0.42]],
  [[0, 0.03], [0.25, 0.42], [0.4, 1], [0, 0.52]],
]
const numbers: Record<string, StreetSign> = { 2: 'bigTwo', 3: 'bigThree', 5: 'bigFive', 6: 'bigSix', 7: 'bigSeven' }

/** Metro entrance after photos 375081691714301 (December 2023) and 166219395581433: dark glazing on granite under a thin roof that reaches far over the doors */
export function addPavilion({ area, parts, pavilion: { outline, front, number, roof } }: { area: Area; parts: StreetParts; pavilion: Pavilion }) {
  const points = signedArea(outline) > 0 ? outline : [...outline].reverse()
  const doorEdge = signedArea(outline) > 0 ? front : (outline.length * 2 - 2 - front) % outline.length
  const [a, b] = [points[doorEdge], points[(doorEdge + 1) % points.length]]
  const base = groundHeight({ area, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2 }) + 0.3
  points.forEach((point, i) => {
    const next = points[(i + 1) % points.length]
    const spot = spotOf({ parts, a: point, b: next, y: base })
    const half = Math.hypot(next[0] - point[0], next[1] - point[1]) / 2
    if (i === doorEdge) addFront({ spot, half, number })
    else addGlazing({ spot, half })
  })
  addRoof({ parts, points, doorEdge, base, colour: new Color(roof) })
}

function signedArea(points: Point2[]) {
  return points.reduce((sum, [x, z], i) => sum + x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * z, 0)
}

/** Middle of a wall, looking away from the building */
function spotOf({ parts, a, b, y }: { parts: StreetParts; a: Point2; b: Point2; y: number }) {
  return new Spot({ parts, origin: new Vector3((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2), angle: Math.atan2(b[1] - a[1], a[0] - b[0]) })
}

function addGlazing({ spot, half }: { spot: Spot; half: number }) {
  spot.box({ material: 'plinth', min: [-half, -1.6, -0.1], max: [half, plinthTop, 0.12], colour: granite })
  const panel = Math.min(half * 0.3, 0.9)
  for (const [from, to] of [[-half, -half + panel], [half - panel, half]]) spot.box({ material: 'metal', min: [from, plinthTop, -0.1], max: [to, wallTop, 0.06], colour: grey })
  const [from, to] = [-half + panel, half - panel]
  spot.quad({ material: 'darkGlass', corners: [[from, plinthTop, 0.02], [to, plinthTop, 0.02], [to, wallTop, 0.02], [from, wallTop, 0.02]], colour: glass })
  const panes = Math.max(Math.round((to - from) / 1.5), 1)
  for (let i = 0; i <= panes; i++) {
    const u = from + ((to - from) * i) / panes
    spot.box({ material: 'metal', min: [u - 0.025, plinthTop, 0], max: [u + 0.025, wallTop, 0.05], colour: frame })
  }
  spot.box({ material: 'metal', min: [-half, wallTop - 0.12, -0.05], max: [half, wallTop + 0.02, 0.07], colour: frame })
}

/** Light portal with glass doors under a metal board, and two granite steps; sign-posters.json brings the letters of the board */
function addFront({ spot, half, number }: { spot: Spot; half: number; number: string }) {
  const portal = Math.min(half - 0.15, 2.6)
  spot.box({ material: 'plinth', min: [-half, -1.6, -0.1], max: [half, 0, 0.1], colour: granite })
  for (const [from, to] of [[-half, -portal], [portal, half]]) {
    spot.box({ material: 'plinth', min: [from, 0, -0.1], max: [to, plinthTop, 0.12], colour: granite })
    spot.box({ material: 'metal', min: [from, plinthTop, -0.1], max: [to, wallTop, 0.04], colour: frame })
  }
  spot.quad({ material: 'darkGlass', corners: [[-portal, doorTop, 0], [portal, doorTop, 0], [portal, wallTop, 0], [-portal, wallTop, 0]], colour: glass })
  for (const u of [-portal, -portal / 2, 0, portal / 2, portal]) spot.box({ material: 'metal', min: [u - 0.025, lintelTop, 0], max: [u + 0.025, wallTop, 0.05], colour: frame })
  spot.box({ material: 'metal', min: [-portal, doorTop, -0.1], max: [portal, lintelTop, reveal], colour: grey })
  addDoors({ spot, portal })
  // a wide portal leaves room for the number beside the board, a narrow one has it on the lintel
  const isWide = portal > 2.3
  const boardHalf = isWide ? 1.7 : portal - 0.03
  spot.box({ material: 'metal', min: [-boardHalf, 2.53, 0.02], max: [boardHalf, 3.2, 0.16], colour: board })
  if (numbers[number] && isWide) spot.sign({ name: numbers[number], from: [portal - 0.5, 2.56], to: [portal - 0.08, 2.98], depth: 0.12 })
  if (numbers[number] && !isWide) spot.sign({ name: numbers[number], from: [portal - 0.3, doorTop + 0.01], to: [portal - 0.06, lintelTop - 0.01], depth: reveal + 0.005 })
  if (half - portal > 0.4) spot.box({ material: 'metal', min: [portal + 0.08, 1.7, 0.04], max: [portal + 0.38, 2.1, 0.06], colour: light })
  for (const [step, depth] of [[0, 1.3], [1, 1.65]]) {
    spot.box({ material: 'plinth', min: [-half, -0.8, 0.1], max: [half, -step * 0.15 - 0.01, depth], colour: granite })
    spot.box({ material: 'metal', min: [-half, -step * 0.15 - 0.008, depth - 0.07], max: [half, -step * 0.15 - 0.004, depth - 0.01], colour: yellow })
  }
  for (const u of [-half + 0.08, half - 0.08]) spot.tube({ material: 'metal', path: [[u, 0, 0.2], [u, 0.95, 0.25], [u, 0.95, 1.6], [u, -0.2, 1.65]], radii: [0.025, 0.025, 0.025, 0.025], sides: 6, colour: rail })
  for (const u of [-portal * 0.5, portal * 0.5]) spot.box({ material: 'glow', min: [u - 0.6, 3.36, 0.8], max: [u + 0.6, 3.4, 0.9], colour: light })
  addMetroSign({ spot, foot: edgeHigh })
}

/** Leaves in two bays: the left one is the way out, the right one the way in */
function addDoors({ spot, portal }: { spot: Spot; portal: number }) {
  const room = portal * 2 - outerPillar * 2 - middlePillar
  const count = Math.max(Math.round(room / leafWidth), 2)
  const wide = room / count
  const leaving = Math.floor(count / 2)
  const middle = -portal + outerPillar + wide * leaving
  for (const [from, to] of [[-portal, -portal + outerPillar], [middle, middle + middlePillar], [portal - outerPillar, portal]]) spot.box({ material: 'metal', min: [from, 0, -0.1], max: [to, doorTop, reveal], colour: grey })
  for (let i = 0; i < count; i++) {
    const from = -portal + outerPillar + wide * i + (i < leaving ? 0 : middlePillar)
    addLeaf({ spot, from, to: from + wide, band: i < leaving ? 'noEntry' : 'wayIn', hasDisc: i === 0 || i === count - 1 })
  }
}

/** Glass door in a bronze-grey steel frame with a coloured band across the pane */
function addLeaf({ spot, from, to, band, hasDisc }: { spot: Spot; from: number; to: number; band: StreetSign; hasDisc: boolean }) {
  const [a, b] = [from + 0.025, to - 0.025]
  spot.quad({ material: 'darkGlass', corners: [[from, 0, 0.03], [to, 0, 0.03], [to, doorTop, 0.03], [from, doorTop, 0.03]], colour: doorGlass })
  for (const u of [from, to]) spot.box({ material: 'metal', min: [u - 0.025, 0, 0.03], max: [u + 0.025, doorTop, 0.05], colour: doorPost })
  for (const [u, v] of [[a, a + 0.065], [b - 0.065, b]]) spot.box({ material: 'metal', min: [u, 0.01, 0.03], max: [v, doorTop - 0.03, 0.075], colour: bronze })
  for (const [low, high] of [[0.01, 0.17], [doorTop - 0.11, doorTop - 0.03]]) spot.box({ material: 'metal', min: [a, low, 0.03], max: [b, high, 0.075], colour: bronze })
  spot.box({ material: 'metal', min: [a, 1, 0.03], max: [a + 0.15, 1.25, 0.08], colour: rail })
  spot.sign({ name: band, from: [a + 0.065, 1.28], to: [b - 0.065, 1.53], depth: 0.04 })
  if (!hasDisc) return
  const outline = Array.from({ length: 14 }, (_, i): [number, number] => [(a + b) / 2 + Math.cos((i * Math.PI) / 7) * 0.075, 1.78 + Math.sin((i * Math.PI) / 7) * 0.075])
  spot.slab({ material: 'metal', outline, from: 0.032, to: 0.04, colour: disc })
}

/** Red M with pointed tips and feet on a forked mast with a ring in the green of line 2, after photos 375081691714301 and 491489302101664 */
function addMetroSign({ spot, foot }: { spot: Spot; foot: number }) {
  const [w, fork, low] = [1, foot + 0.82, foot + 1.05]
  spot.tube({ material: 'metal', path: [[0, foot - 0.1, w], [0, fork, w]], radii: [0.045, 0.045], sides: 10, colour: light })
  spot.tube({ material: 'glow', path: [[0, foot + 0.38, w], [0, foot + 0.58, w]], radii: [0.065, 0.065], sides: 12, colour: green })
  for (const side of [-1, 1]) {
    spot.tube({ material: 'metal', path: [[0, fork - 0.03, w], [side * 0.3, low + 0.01, w]], radii: [0.03, 0.03], sides: 6, colour: light })
    for (const part of letterHalf) {
      const outline = part.map(([x, y]): [number, number] => [side * x * 0.48, low + y * 0.8])
      if (side < 0) outline.reverse()
      spot.slab({ material: 'metal', outline, from: w - 0.06, to: w + 0.06, colour: light })
      spot.slab({ material: 'glow', outline, from: w + 0.06, to: w + 0.085, colour: red })
      spot.slab({ material: 'glow', outline, from: w - 0.085, to: w - 0.06, colour: red })
    }
  }
}

/** The underside rises from the walls to a thin edge */
function addRoof({ parts, points, doorEdge, base, colour }: { parts: StreetParts; points: Point2[]; doorEdge: number; base: number; colour: Color }) {
  const edges = points.map((point, i) => lineOf({ a: point, b: points[(i + 1) % points.length] }))
  const reach = edges.map((edge) => (edge.dx * edges[doorEdge].dx + edge.dz * edges[doorEdge].dz > 0.95 ? porch : overhang))
  const corners = edges.map((edge, i) => crossing({ first: edges.at(i - 1) ?? edge, firstReach: reach.at(i - 1) ?? overhang, second: edge, secondReach: reach[i], fallback: points[i] }))
  const [cx, cz] = [0, 1].map((k) => corners.reduce((sum, corner) => sum + corner[k], 0) / corners.length)
  const metal = parts.at({ material: 'metal', x: points[0][0], z: points[0][1] })
  const middle = new Vector3(cx, base + edgeHigh + 0.12, cz)
  corners.forEach((corner, i) => {
    const k = (i + 1) % corners.length
    const [low, nextLow, high, nextHigh] = [at(corner, edgeLow), at(corners[k], edgeLow), at(corner, edgeHigh), at(corners[k], edgeHigh)].map((p) => p.setY(p.y + base))
    const [wall, nextWall] = [at(points[i], wallTop), at(points[k], wallTop)].map((p) => p.setY(p.y + base))
    metal.quad(nextLow, low, high, nextHigh, [0, 0, low.distanceTo(nextLow), edgeHigh - edgeLow], colour)
    metal.quad(nextWall, wall, low, nextLow, [0, 0, low.distanceTo(nextLow), overhang], soffit)
    metal.triangle(nextHigh, high, middle, colour)
  })
}

function lineOf({ a, b }: { a: Point2; b: Point2 }) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  return { x: a[0], z: a[1], dx: (b[0] - a[0]) / length, dz: (b[1] - a[1]) / length }
}

/** Corner where two walls meet after both have moved outwards */
function crossing({ first, firstReach, second, secondReach, fallback }: { first: ReturnType<typeof lineOf>; firstReach: number; second: ReturnType<typeof lineOf>; secondReach: number; fallback: Point2 }): Point2 {
  const turn = first.dx * second.dz - first.dz * second.dx
  const [ax, az] = [first.x + first.dz * firstReach, first.z - first.dx * firstReach]
  const [bx, bz] = [second.x + second.dz * secondReach, second.z - second.dx * secondReach]
  if (Math.abs(turn) < 0.03) return [fallback[0] + second.dz * secondReach, fallback[1] - second.dx * secondReach]
  const t = ((bx - ax) * second.dz - (bz - az) * second.dx) / turn
  return [ax + first.dx * t, az + first.dz * t]
}

function at([x, z]: Point2, y: number) {
  return new Vector3(x, y, z)
}
