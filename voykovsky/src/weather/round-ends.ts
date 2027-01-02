import { MathUtils } from 'three/webgpu'
import type { DriftCorner, DriftEnds } from './drift'
import { findUnevenness } from './find-unevenness'
import { ridgeEnd } from './ridge-end'
import type { Finder } from './car-traces'

/** Metres to both sides of its line within which a ridge ends where a car has driven through it */
const core = 0.5
/** Closeness of the bends of the rim of an end */
const bends = 1.5

/** Lets a ridge end in a round uneven heap, where its line ends and before the tracks of cars: there its cross-section goes on around the end. Leaves out the sections of its neighbours */
export function roundEnds({ rows, ends: { asides, lifts, past, before, after }, clearedAt }: { rows: DriftCorner[][]; ends: DriftEnds; clearedAt: Finder }): DriftCorner[][] {
  const isCrossed = past.map((_, i) => rows.some((row, r) => Math.abs(asides[r]) < core && clearedAt(row[i]) > 0.4))
  const beyond = past.map((metres, i) => Math.max(metres, ridgeEnd.reach - findNearest({ isCrossed, i }) * ridgeEnd.step))
  const [rises, last] = [past.map((_, i) => rows.map((row) => row[i].rise)), past.length - after]
  return rows.map((row, r) => row.slice(before, last).map((corner, k) => {
    const i = before + k
    if (beyond[i] <= 0) return corner
    const { x, y, z } = corner
    const ending = Math.min(beyond[i] / ridgeEnd.reach, 1)
    const rough = 1 + (0.9 - findUnevenness({ x: x * bends, z: z * bends })) * ridgeEnd.wander
    // as far from the end of the line as this is from the line itself elsewhere
    const away = Math.hypot(asides[r], beyond[i] * rough)
    const side = asides[r] / away
    const rise = readAround({ asides, values: rises[i], away, side })
    return { ...corner, y: y - lifts[r] + readAround({ asides, values: lifts, away, side }), rise: rise > 0 ? rise * (1 - ending * ridgeEnd.lower) - ending * ridgeEnd.sunk : rise }
  }))
}

/** Sections to the nearest one that a car has crossed */
function findNearest({ isCrossed, i }: { isCrossed: boolean[]; i: number }) {
  for (let k = 0; k <= ridgeEnd.sections; k++) if (isCrossed[i - k] || isCrossed[i + k]) return k
  return Infinity
}

/** Value at a distance from the end of the line; side goes from -1 on its left to 1 on its right */
function readAround({ asides, values, away, side }: { asides: number[]; values: number[]; away: number; side: number }) {
  return MathUtils.lerp(readAt({ asides, values, away: -away }), readAt({ asides, values, away }), side / 2 + 0.5)
}

/** Value between those of the two rows beside a place across a ridge */
function readAt({ asides, values, away }: { asides: number[]; values: number[]; away: number }) {
  const next = asides.findIndex((aside) => aside >= away)
  if (next === 0) return values[0]
  if (next < 0) return values[values.length - 1]
  return MathUtils.mapLinear(away, asides[next - 1], asides[next], values[next - 1], values[next])
}
