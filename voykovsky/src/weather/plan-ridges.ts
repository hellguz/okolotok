import type { Point2 } from '../world/area'
import type { DriftPlan } from './drift'
import { findUnevenness } from './find-unevenness'
import { ridgeEnd } from './ridge-end'

/** One row of a ridge: metres to the right of the line, metres above the ground there, how high snow lies and how dirty it is */
export interface RidgeRow { aside: number; lift: number; rise: number; soil: number }

/** Metres of the pieces that are made at once */
const longest = 6
const { step } = ridgeEnd
/** Sections to both sides from which a bend is read, and how much narrower ridges are in it */
const bendReach = 4
const tightening = 1.1
/** Share of the width by which the edges wander, as nobody shovels along a ruler */
const wander = 0.38
/** Closeness of the bends of the edges, as a share of that of the lumps; closer ones would change from one section to the next and look like teeth */
const bends = 0.18

/** Snow along a line in short pieces; pastAt, for ridges with round ends, says how many metres a place lies past the point where the ridge begins to end; amount says how much of it lies at a place, so that doors and crossings stay free; grain is how close together its lumps are, below 1 for smooth ones; eaves is how many metres to the left of the line roofs may reach */
export function planRidges({ points, rows, amount, pastAt, heightAt, grain = 1, eaves }: { points: Point2[]; rows: RidgeRow[]; grain?: number; eaves?: number; amount: (place: Point2) => number; pastAt?: (place: Point2) => number; heightAt: (place: Point2) => number }): DriftPlan[] {
  const line = divide(points)
  const count = Math.round(longest / step)
  return Array.from({ length: Math.ceil((line.length - 1) / count) }, (_, i) => {
    const [from, to] = [i * count, Math.min((i + 1) * count, line.length - 1)]
    const [x, z] = line[from]
    if (!pastAt) return { x, z, create: () => createRidge({ sections: cutAll({ line, from, to, amount }), rows, heightAt, grain, eaves }) }
    // a piece has to know what lies beyond it, so that both sides of a joint end alike
    const [before, after] = [Math.min(from, ridgeEnd.sections), Math.min(line.length - 1 - to, ridgeEnd.sections)]
    return { x, z, create: () => {
      const sections = cutAll({ line, from: from - before, to: to + after, amount })
      const ends = { asides: rows.map(({ aside }) => aside), lifts: rows.map(({ lift }) => lift), past: sections.map((section) => pastAt([section.x, section.z])), before, after }
      return { ...createRidge({ sections, rows, heightAt, grain, eaves }), ends }
    } }
  })
}

/** Where the line is cut across: the way to its right, metres to the middle of its bend (below 0 to the left) and how much snow lies there */
interface Section { x: number; z: number; right: Point2; bend: number; share: number }

function cutAll({ line, from, to, amount }: { line: Point2[]; from: number; to: number; amount: (place: Point2) => number }) {
  return Array.from({ length: to - from + 1 }, (_, k) => cut({ line, at: from + k, amount }))
}

function cut({ line, at, amount }: { line: Point2[]; at: number; amount: (place: Point2) => number }): Section {
  const [before, after] = [line[Math.max(at - 1, 0)], line[Math.min(at + 1, line.length - 1)]]
  const [along, down] = [after[0] - before[0], after[1] - before[1]]
  const length = Math.hypot(along, down) || 1
  const [x, z] = line[at]
  return { x, z, right: [-down / length, along / length], bend: findBend({ line, at }), share: amount(line[at]) }
}

/** Metres to the middle of the bend at a place on a line; to the left they are below 0 */
function findBend({ line, at }: { line: Point2[]; at: number }) {
  const reach = Math.min(bendReach, at, line.length - 1 - at)
  if (reach === 0) return Infinity
  const [[a, b], [x, z], [c, d]] = [line[at - reach], line[at], line[at + reach]]
  const turn = Math.atan2((x - a) * (d - z) - (z - b) * (c - x), (x - a) * (c - x) + (z - b) * (d - z))
  return turn === 0 ? Infinity : (Math.hypot(x - a, z - b) + Math.hypot(c - x, d - z)) / 2 / turn
}

function createRidge({ sections, rows, heightAt, grain, eaves }: { sections: Section[]; rows: RidgeRow[]; grain: number; eaves: number | undefined; heightAt: (place: Point2) => number }) {
  return { isOnGround: true, soil: rows.map(({ soil }) => soil), rows: rows.map((row) => sections.map((section) => createCorner({ section, row, heightAt, grain, eaves }))) }
}

function createCorner({ section: { x, z, right, bend, share }, row: { aside, lift, rise }, heightAt, grain, eaves }: { section: Section; row: RidgeRow; grain: number; eaves: number | undefined; heightAt: (place: Point2) => number }) {
  // each side wanders as a whole, so that its rows never cross, and in long bends without teeth; the middle stays on the line
  const wide = aside * (1 + wander * (findUnevenness({ x: (x + Math.sign(aside) * 9) * bends, z: z * bends }) - 0.9) * 2)
  // on the inner side of a bend the ridge gets narrower before its sections cross
  const isInside = wide * bend > 0 && Math.abs(bend) < 30
  const away = isInside ? wide / (1 + Math.abs(wide / bend) * tightening) : wide
  const place: Point2 = [x + right[0] * away, z + right[1] * away]
  // where nothing lies the ridge hides below the ground, and it narrows before it ends
  const isThere = Math.min(share * 3, 1)
  const height = rise > 0 ? rise * share * findUnevenness({ x: place[0] * grain, z: place[1] * grain }) : rise
  const sky = eaves !== undefined && away > -eaves ? { x: x - right[0] * eaves, z: z - right[1] * eaves } : undefined
  return { x: place[0], y: heightAt(place) + lift * isThere, z: place[1], rise: height - (1 - isThere) * 0.25, sky }
}

function divide(points: Point2[]): Point2[] {
  return [points[0], ...points.slice(1).flatMap(([x, z], i) => {
    const [fromX, fromZ] = points[i]
    const count = Math.max(Math.ceil(Math.hypot(x - fromX, z - fromZ) / step), 1)
    return Array.from({ length: count }, (_, k): Point2 => [fromX + ((x - fromX) * (k + 1)) / count, fromZ + ((z - fromZ) * (k + 1)) / count])
  })]
}
