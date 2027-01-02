import { MathUtils } from 'three/webgpu'
import type { Area } from '../world/area'
import { groundHeight } from '../world/ground-height'
import type { CarSpot } from './car-spot'
import { trackHalf, type CarTraces } from './car-traces'
import type { WayStep } from './find-car-way'
import { findHeapAge } from './find-heap-age'
import { findUnevenness } from './find-unevenness'
import { pickTraceCare } from './pick-trace-care'
import type { LyingSnow, SnowPlan, SnowPoint } from './snow-sheet'

const { lerp, smoothstep } = MathUtils
/** Across the way from its middle outwards: metres, share of the snow that wheels pressed down there, share of what they pushed up, and how far the ground shows */
const half = [{ off: 0.26, rut: 0.14, ridge: 0.1, bare: 0 }, { off: 0.42, rut: 0.12, ridge: 0.45, bare: 0 }, { off: 0.54, rut: 0.12, ridge: 0.8, bare: 0 }, { off: 0.62, rut: 0.45, ridge: 0.4, bare: 0.1 }, { off: 0.68, rut: 0.92, ridge: 0, bare: 0.8 }, { off: 0.77, rut: 1, ridge: 0, bare: 1 }, { off: 0.86, rut: 0.92, ridge: 0, bare: 0.8 }, { off: 0.93, rut: 0.45, ridge: 0.4, bare: 0.1 }, { off: 1.03, rut: 0, ridge: 0.95, bare: 0 }, { off: 1.16, rut: 0, ridge: 0.75, bare: 0 }, { off: 1.36, rut: 0, ridge: 0.3, bare: 0 }, { off: 1.62, rut: 0, ridge: 0.05, bare: 0 }, { off: trackHalf, rut: 0, ridge: 0, bare: 0 }]
const across = [...half.map((point) => ({ ...point, off: -point.off })).reverse(), { off: 0, rut: 0.14, ridge: 0, bare: 0 }, ...half]
/** Share of the snow that a wheel leaves pressed in its track, when it still snows and when it does not, and the most metres */
const pressed = { snowing: 0.45, calm: 0.25, most: 0.1 }
/** Metres of snow that wheels push up beside them, per metre of snow and the most */
const pushed = { share: 0.2, most: 0.045 }
/** Metres of snow below which only the wheels themselves show, and how high their tracks then lie above the ground */
const thin = { from: 0.025, to: 0.09, up: 0.012 }
/** How far the ground shows in tracks through thin and deep snow, and how much of that is left while it snows */
const bare = { thin: 0.75, deep: 0.35, snowing: 0.65 }

/** Metres on the way from an empty place over which the snow begins */
const cleared = { from: 0.5, to: 1.3 }

/** Tracks of cars that were driven, from where they stand to the road */
export function planCarTracks({ area, spots, traces }: { area: Area; spots: CarSpot[]; traces: CarTraces }): SnowPlan[] {
  return spots.map((spot) => ({ x: spot.x, z: spot.z, create: (snow) => {
    const care = pickTraceCare({ spot, stores: snow.stores })
    if (care === undefined || care === 'scraped' || snow.stores.depths.openGround < thin.from) return undefined
    const way = traces.findWay({ spot, usualAt: snow.usualAt })
    // the empty place itself lies open, see plan-car-heaps.ts
    const steps = spot.isGone ? way?.filter(({ gone }) => gone >= cleared.from) : way
    const lies = snow.findAround(spot)
    return steps && { rows: across.map((line) => steps.map((step) => createPoint({ area, line, step, snow, lies, isGone: spot.isGone }))), soil: across.map(() => 0), isOnGround: true, isFine: true }
  } }))
}

function createPoint({ area, line: { off, rut, ridge, bare: open }, step: { x: u, z: w, ahead, strength, gone }, snow, lies, isGone }: { area: Area; line: (typeof across)[number]; step: WayStep; snow: LyingSnow; lies: LyingSnow['wholeAt']; isGone: boolean }): SnowPoint {
  // no wheel keeps its line to the centimetre
  const swing = (findUnevenness({ x: u * 0.9, z: w * 0.9 }) - 0.9) * 0.12
  const away = off + swing
  const [x, z] = [u - ahead.z * away, w + ahead.x * away]
  const depth = lies({ x, z }) * (isGone ? smoothstep(gone, cleared.from, cleared.to) : 1)
  const { calmDays } = snow.stores
  const lumps = findUnevenness({ x: x * 1.7, z: z * 1.7 })
  // thaw evens tracks out, and the ground shows only here and there in them
  const fresh = 1 - findHeapAge(snow.stores)
  const patches = smoothstep(findUnevenness({ x: x * 0.8 + 5, z: z * 0.8 }), 0.75, 1.15) * fresh
  const left = Math.min(depth * (calmDays > 0 ? pressed.calm : pressed.snowing), pressed.most) * (0.75 + lumps * 0.3)
  const isDeep = smoothstep(depth, thin.from, thin.to)
  const deep = lerp(depth, left, rut * strength * lerp(0.4, 1, fresh)) + Math.min(depth * pushed.share, pushed.most) * ridge * strength * lumps * fresh
  const shallow = open > 0 && strength > 0.05 ? lerp(-0.02, thin.up, Math.min(open * 2, 1) * fresh) : -0.03
  const shows = open * strength * lerp(bare.thin, bare.deep, smoothstep(depth, 0.04, 0.14)) * (calmDays > 0 ? 1 : bare.snowing)
  return { x, y: groundHeight({ area, x, z }), z, outX: 0, outZ: 0, up: lerp(shallow, deep, isDeep), blend: 1 - Math.max(rut, ridge) * strength * 0.75 * isDeep, bare: shows * patches }
}
