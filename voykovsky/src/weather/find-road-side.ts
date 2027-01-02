import type { CarSpot } from './car-spot'
import { fromCarMetres } from './from-car-metres'

export type CarSide = 'front' | 'rear' | 'left' | 'right'

/** Metres beyond a car at which the ground tells where the road is, and how much less snow lies there on a usual winter day */
const roadside = { away: [1.1, 1.8, 2.6], less: 0.03 }

/** The side of a car on which the road is, if one can be told */
export function findRoadSide({ spot, usualAt }: { spot: CarSpot; usualAt: (place: { x: number; z: number }) => number }): CarSide | undefined {
  const { min, max } = spot.box
  const depthAt = (along: number, aside: number) => usualAt(fromCarMetres({ spot, along, aside }))
  const mean = (find: (away: number) => number) => roadside.away.reduce((sum, away) => sum + find(away), 0) / roadside.away.length
  const [front, rear, left, right] = [mean((away) => depthAt(max.x + away, 0)), mean((away) => depthAt(min.x - away, 0)), mean((away) => depthAt(0, min.z - away)), mean((away) => depthAt(0, max.z + away))]
  const [alongside, endwise] = [Math.abs(left - right), Math.abs(front - rear)]
  if (Math.max(alongside, endwise) < roadside.less) return undefined
  if (alongside > endwise) return left < right ? 'left' : 'right'
  return front < rear ? 'front' : 'rear'
}
