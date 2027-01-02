import { MathUtils } from 'three/webgpu'
import type { CarSpot } from './car-spot'
import { findCarWay, type WayStep } from './find-car-way'
import { findRoadSide } from './find-road-side'
import { pickTraceCare, type TraceCare } from './pick-trace-care'
import { toCarMetres } from './to-car-metres'
import type { WeatherStores } from './weather-stores'

/** Half the width in metres that wheels and what they push aside take up */
export const trackHalf = 2.05
/** Trodden snow by the driver's door: metres ahead of the middle of the car at which it begins and ends, how far from its side, and the metres of whole snow around it that are shaped with it */
export const doorStep = { from: -1.4, to: 1.95, out: 1.75, rim: 0.45 }
/** Metres around a place that is empty now over which the snow rises */
export const goneRim = 1.25
/** Metres from the edge of a trace at which other snow begins to make way for it, and has done so; far enough inside for the coarse sheets of the ground */
const giveWay = { from: 0.62, to: 1.05 }
/** Farthest metres from a car that its traces reach */
const farthest = 14

export type Finder = (place: { x: number; z: number }) => number

/** What a car left in the snow around it */
interface Trace { spot: CarSpot; care: TraceCare; way: WayStep[] | undefined; low: { x: number; z: number }; high: { x: number; z: number } }

/** Knows where cars and their drivers have changed the snow: the tracks of those that were driven, the trodden place by the door, and places whose car is gone */
export class CarTraces {
  private spots: CarSpot[]
  private ways = new Map<CarSpot, WayStep[] | undefined>()

  constructor(spots: CarSpot[]) {
    this.spots = spots
  }

  /** Tells for the places of a cell how far snow has made way there, 0-1, also without the traces of one car */
  findCleared({ x, z, reach, stores, usualAt, except }: { x: number; z: number; reach: number; except?: CarSpot; stores: WeatherStores; usualAt: Finder }): Finder {
    const near = this.spots.filter((spot) => spot !== except && Math.hypot(spot.x - x, spot.z - z) < reach + farthest).flatMap((spot) => {
      const care = pickTraceCare({ spot, stores })
      const way = care === undefined || care === 'scraped' ? undefined : this.findWay({ spot, usualAt })
      return care === undefined || (care === 'gone' && !way) ? [] : [enclose({ spot, care, way })]
    })
    return (place) => near.reduce((most, trace) => Math.max(most, MathUtils.smoothstep(measureInside({ trace, ...place }), giveWay.from, giveWay.to)), 0)
  }

  /** How far the wheels of a car have crossed a place, 0-1 */
  findCrossed({ spot, x, z }: { spot: CarSpot; x: number; z: number }) {
    const way = this.ways.get(spot)
    return way ? MathUtils.smoothstep(measureWay({ way, x, z }), giveWay.from, giveWay.to) : 0
  }

  /** The way of a car to the road, the same in every weather */
  findWay({ spot, usualAt }: { spot: CarSpot; usualAt: Finder }) {
    if (!this.ways.has(spot)) {
      const side = findRoadSide({ spot, usualAt }) ?? (spot.isGone ? undefined : 'left')
      const others = this.spots.filter((other) => !other.isGone && Math.hypot(other.x - spot.x, other.z - spot.z) < farthest)
      this.ways.set(spot, side && findCarWay({ spot, side, others, usualAt }))
    }
    return this.ways.get(spot)
  }
}

/** Adds the rectangle around a trace, so that most places are told apart from it at once */
function enclose({ spot, care, way = [] }: { spot: CarSpot; care: TraceCare; way?: WayStep[] }): Trace {
  const [xs, zs] = [way.map(({ x }) => x), way.map(({ z }) => z)]
  const around = 4.7
  return { spot, care, way: way.length > 0 ? way : undefined, low: { x: Math.min(spot.x - around, ...xs.map((x) => x - trackHalf)), z: Math.min(spot.z - around, ...zs.map((z) => z - trackHalf)) }, high: { x: Math.max(spot.x + around, ...xs.map((x) => x + trackHalf)), z: Math.max(spot.z + around, ...zs.map((z) => z + trackHalf)) } }
}

/** Metres from the edge of a trace to a place in it; below 0 outside */
function measureInside({ trace: { spot, care, way, low, high }, x, z }: { trace: Trace; x: number; z: number }) {
  if (x < low.x || x > high.x || z < low.z || z > high.z) return -1
  const { along, aside } = toCarMetres({ spot, x, z })
  const { min, max } = spot.box
  const place = care === 'gone'
    ? Math.min(max.x + goneRim - along, along - min.x + goneRim, max.z + goneRim - Math.abs(aside))
    : Math.min(along - doorStep.from, doorStep.to - along, aside - min.z + doorStep.out, min.z + 0.3 - aside)
  return Math.max(place, way ? measureWay({ way, x, z }) : -1)
}

function measureWay({ way, x, z }: { way: WayStep[]; x: number; z: number }) {
  let [nearest, at] = [Infinity, 0]
  way.forEach((step, i) => {
    const away = (step.x - x) ** 2 + (step.z - z) ** 2
    if (away < nearest) [nearest, at] = [away, i]
  })
  const { ahead, x: u, z: w, gone } = way[at]
  const along = (x - u) * ahead.x + (z - w) * ahead.z
  const off = Math.abs((z - w) * ahead.x - (x - u) * ahead.z)
  return Math.min(trackHalf - off, gone + along, way[way.length - 1].gone - gone - along)
}
