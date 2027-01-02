import { MathUtils, Vector3 } from 'three/webgpu'
import type { Area } from '../world/area'
import { groundHeight } from '../world/ground-height'
import type { CarSpot } from './car-spot'
import type { CarTraces } from './car-traces'
import { findHeapAge } from './find-heap-age'
import { findRoadSide, type CarSide } from './find-road-side'
import { findUnevenness } from './find-unevenness'
import { pickCarCare, type CarCare } from './pick-car-care'
import { pickTraceCare } from './pick-trace-care'
import type { LyingSnow, SnowPlan, SnowPoint } from './snow-sheet'
import { walkAroundCar } from './walk-around-car'

/** From below a car outwards: metres from its outline, how high slid snow lies there and how high the snow that nobody has touched */
const around = [{ out: -0.3, slid: 0.3, whole: 1 }, { out: -0.05, slid: 0.75, whole: 1 }, { out: 0.2, slid: 1, whole: 0.95 }, { out: 0.45, slid: 0.65, whole: 0.7 }, { out: 0.75, slid: 0.2, whole: 0.28 }, { out: 1.1, slid: -0.2, whole: -0.2 }]
/** The same for a car that was dug out: bare beside it, then a wall of what was thrown there */
const wall = [{ out: 0.22, slid: 0, whole: -0.2 }, { out: 0.36, slid: 0, whole: 0.2 }, { out: 0.55, slid: 0, whole: 0.95 }, { out: 0.8, slid: 0, whole: 1 }, { out: 1.1, slid: 0, whole: 0.45 }, { out: 1.5, slid: 0, whole: -0.2 }]
/** The same from the middle of a place whose car has left: bare below it, then the snow that lay against it */
const empty = [{ out: -0.95, whole: 0 }, { out: -0.55, whole: 0 }, { out: -0.2, whole: 0.02 }, { out: -0.04, whole: 0.2 }, { out: 0.1, whole: 0.72 }, { out: 0.26, whole: 1 }, { out: 0.48, whole: 0.85 }, { out: 0.76, whole: 0.42 }, { out: 1.05, whole: 0.1 }, { out: 1.35, whole: -0.2 }]
/** Snow that has fallen on such a place since: share of the snow there and the most metres, and how far the ground shows, when it still snows and when it does not */
const emptied = { share: 0.22, most: 0.035, snowing: 0.35, calm: 0.75 }
/** Points around a car */
const count = 44
/** Metres of heap per metre of slid snow in front, at the sides and behind, and the most */
const heaped = { front: 1.7, side: 0.8, rear: 1, most: 0.42 }
/** Metres of snow beside cars per metre on open ground, where nobody has trodden and where it was thrown, and the most: below bumpers and sills */
const untouched = { left: 0.55, thrown: 0.75, most: 0.42, wall: 0.7 }
/** Thin rim beside every car where snow lies, per metre of it and the most: hides the straight edge of the bare place below */
const rim = { share: 0.3, most: 0.035 }
/** Share of the bank of a road that ploughs push against the cars beside it, and the most metres of it */
const ploughed = { share: 0.6, most: 0.5 }
/** Share of what slid that lies beside cars whose snow mostly still holds */
const held = 0.3
/** How dirty heaps beside cars are, and how much more once they are old */
const soil = { fresh: 0.03, old: 0.3 }
/** Metres by which the rim of a heap hides below the snow around it */
const hidden = 0.03
/** Metres of a heap that is worth a shape */
const least = 0.03
/** Share of its width by which the rim of a heap wanders */
const wander = 0.7
/** Where the wall around a car that was dug out runs out towards its open side, from 0 beside the car to 1 there, and the share of its reach that is left at its ends: a wall that kept its width around the corner stuck out as a tongue once it had melted */
const ending = { front: { from: -0.1, to: 0.5 }, side: { from: 0.1, to: 0.8 }, reach: 0.3 }
/** Share of a heap's reach and of what slid that is left at the corners of a car: points there lie out ahead and aside at once, and little slides off over a corner */
const corners = { reach: 0.65, slid: 0.5 }
/** Share by which a heap reaches farther out at the middle of the front and the rear, so that it bulges instead of ending straight */
const bulge = 0.4
const middle = new Vector3()

/** Metres of heaps at the four sides of a car */
interface Sides { front: number; rear: number; left: number; right: number }

/** Snow beside parked cars: what nobody has cleared, walls around those that were dug out, what a plough pushed there and what slid off them */
export function planCarHeaps({ area, spots, traces }: { area: Area; spots: CarSpot[]; traces: CarTraces }): SnowPlan[] {
  return spots.map((spot) => ({ x: spot.x, z: spot.z, create: (snow) => (spot.isGone ? createEmptyPlace({ area, spot, traces, snow }) : createHeap({ area, spot, snow })) }))
}

function createHeap({ area, spot, snow }: { area: Area; spot: CarSpot; snow: LyingSnow }) {
  const { box, matrix, chance } = spot
  const care = pickCarCare({ chance, stores: snow.stores })
  const slid = findSlid({ care, snow })
  const whole = findWhole({ care, spot, snow })
  const open = care === 'dug' ? findOpenSide({ spot, snow }) : undefined
  const thin = care === 'dug' ? 0 : Math.min(snow.stores.depths.openGround * rim.share, rim.most)
  if (Math.max(...Object.values(slid), ...Object.values(whole)) < least && thin < 0.01) return undefined
  const rows = (care === 'dug' ? wall : around).map((row) => Array.from({ length: count + 1 }, (_, i): SnowPoint => {
    const share = (i % count) / count
    const { x, z, end, aside } = walkAroundCar({ box, share, out: row.out })
    middle.set(x, 0, z).applyMatrix4(matrix)
    const rough = findUnevenness({ x: middle.x * 1.3, z: middle.z * 1.3 })
    const thrown = open ? findThrown({ open, end, aside }) : 1
    const corner = findCorner({ end, aside })
    const reach = MathUtils.lerp(Math.min(row.out, wall[0].out), row.out, MathUtils.lerp(ending.reach, 1, thrown) * MathUtils.lerp(1, corners.reach, corner) * (1 + bulge * Math.abs(end) * (1 - aside ** 2)))
    // no rim runs along the car like a ruler
    const far = walkAroundCar({ box, share, out: reach > 0.3 ? reach * (1 + (rough - 0.9) * wander) : reach })
    middle.set(far.x, 0, far.z).applyMatrix4(matrix)
    const [cx, cz] = [middle.x, middle.z]
    const base = snow.depthAt({ x: cx, z: cz })
    const y = groundHeight({ area, x: cx, z: cz })
    if (row.whole < 0) return { x: cx, y, z: cz, outX: 0, outZ: 0, up: base - 0.05, blend: 1 }
    const lumps = Math.max(findUnevenness({ x: cx * 1.6, z: cz * 1.6 }) * 1.5 - 0.45, 0.1)
    const own = Math.min(Math.max(mixSides({ sides: slid, end, aside }), 0) * lumps, heaped.most) * row.slid * MathUtils.lerp(1, corners.slid, corner)
    const stands = Math.max(mixSides({ sides: whole, end, aside }) * (0.55 + rough * 0.5) * row.whole * thrown - base, 0)
    // drivers, their doors and their wheels went through it
    const added = Math.max(own, stands, thin * row.whole) * (1 - snow.clearedAt({ x: cx, z: cz }))
    return { x: cx, y, z: cz, outX: 0, outZ: 0, up: base + added - hidden * (1 - MathUtils.smoothstep(added, 0, 0.03)), blend: 1 - MathUtils.smoothstep(added, 0.02, 0.14) }
  }))
  return { rows, soil: rows.map(() => soil.fresh + soil.old * findHeapAge(snow.stores)), isOnGround: true }
}

/** Where a car stood for days and has left: a bare place with the snow that lay around it, open to the road */
function createEmptyPlace({ area, spot, traces, snow }: { area: Area; spot: CarSpot; traces: CarTraces; snow: LyingSnow }) {
  if (pickTraceCare({ spot, stores: snow.stores }) === undefined || !traces.findWay({ spot, usualAt: snow.usualAt })) return undefined
  const { box, matrix } = spot
  const whole = findWhole({ care: 'holds', spot, snow })
  const road = findRoadSide({ spot, usualAt: snow.usualAt })
  if (road) whole[road] = 0
  const open = snow.stores.calmDays > 0 ? emptied.calm : emptied.snowing
  const rows = empty.map((row) => Array.from({ length: count + 1 }, (_, i): SnowPoint => {
    const share = (i % count) / count
    const { x, z, end, aside } = walkAroundCar({ box, share, out: row.out })
    middle.set(x, 0, z).applyMatrix4(matrix)
    const rough = findUnevenness({ x: middle.x * 1.3, z: middle.z * 1.3 })
    const far = walkAroundCar({ box, share, out: row.out > -0.3 ? row.out + (rough - 0.9) * 0.3 : row.out })
    middle.set(far.x, 0, far.z).applyMatrix4(matrix)
    const [cx, cz] = [middle.x, middle.z]
    const lies = snow.wholeAt({ x: cx, z: cz })
    const y = groundHeight({ area, x: cx, z: cz })
    if (row.whole < 0) return { x: cx, y, z: cz, outX: 0, outZ: 0, up: lies - 0.05, blend: 1 }
    const floor = MathUtils.lerp(Math.min(lies * emptied.share, emptied.most) + 0.012, lies, MathUtils.smoothstep(row.out, 0, 0.5))
    const stands = Math.max(mixSides({ sides: whole, end, aside }) * (0.55 + rough * 0.5) * row.whole - floor, 0) * (1 - traces.findCrossed({ spot, x: cx, z: cz }))
    return { x: cx, y, z: cz, outX: 0, outZ: 0, up: floor + stands, blend: 1 - MathUtils.smoothstep(stands, 0.02, 0.14), bare: open * (0.6 + rough * 0.4) * (1 - MathUtils.smoothstep(row.out, -0.1, 0.12)) }
  }))
  return { rows, soil: rows.map(() => soil.fresh + soil.old * findHeapAge(snow.stores)), isOnGround: true }
}

/** Metres of what slid off, and of what people who drive or scrape brushed off by hand */
function findSlid({ care, snow: { stores: { slid, depths } } }: { care: CarCare; snow: LyingSnow }): Sides {
  if (care === 'dug') return { front: 0, rear: 0, left: 0, right: 0 }
  const brushed = care === 'driven' || care === 'scraped' ? Math.min(depths.carGlass + depths.carBonnet, 0.2) : 0
  const share = care === 'holds' ? held : 1
  const [fromGlass, fromBonnet] = [slid.carGlass * share + brushed / 2, slid.carBonnet * share + brushed / 2]
  const side = (fromGlass * 0.6 + slid.carRoof) * heaped.side
  return { front: (fromGlass * 0.4 + fromBonnet) * heaped.front, rear: (fromGlass + slid.carRoof * 0.5) * heaped.rear, left: side, right: side }
}

/** Metres above the ground of what lies there because nobody has driven or cleared it away, higher where a plough came by */
function findWhole({ care, spot, snow }: { care: CarCare; spot: CarSpot; snow: LyingSnow }): Sides {
  if (care === 'driven' || care === 'scraped') return { front: 0, rear: 0, left: 0, right: 0 }
  const { depths, bank } = snow.stores
  const lies = care === 'dug' ? Math.min(depths.openGround * untouched.thrown, untouched.wall) : Math.min(depths.openGround * untouched.left, untouched.most)
  const sides: Sides = { front: lies, rear: lies, left: lies, right: lies }
  const road = care === 'dug' ? undefined : findRoadSide({ spot, usualAt: snow.usualAt })
  if (road) sides[road] = Math.max(lies, Math.min(bank * ploughed.share, ploughed.most))
  return sides
}

/** People leave by the way they dug */
function findOpenSide({ spot, snow }: { spot: CarSpot; snow: LyingSnow }): CarSide {
  return findRoadSide({ spot, usualAt: snow.usualAt }) ?? 'front'
}

/** Share of the wall that stands at a place around a car: none on the open side, and its ends slope down before the corners there */
function findThrown({ open, end, aside }: { open: CarSide; end: number; aside: number }) {
  const { from, to } = open === 'front' || open === 'rear' ? ending.front : ending.side
  const towards = { front: end, rear: -end, left: -aside, right: aside }[open]
  return 1 - MathUtils.smoothstep(towards, from, to)
}

/** 1 at the four corners of a car, 0 at the middle of its sides */
function findCorner({ end, aside }: { end: number; aside: number }) {
  return Math.min(Math.abs(end) * 2, 1) * MathUtils.smoothstep(Math.abs(aside), 0.4, 0.85)
}

/** end is 1 at the front of a car and -1 at its rear, aside the same for its right and left */
function mixSides({ sides: { front, rear, left, right }, end, aside }: { sides: Sides; end: number; aside: number }) {
  const beside = MathUtils.lerp(left, right, MathUtils.smoothstep(aside, -0.6, 0.6))
  return MathUtils.lerp(beside, end > 0 ? front : rear, Math.abs(end))
}
