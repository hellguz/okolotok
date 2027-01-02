import { MathUtils } from 'three/webgpu'
import type { CarSpot } from './car-spot'
import { pickCarCare } from './pick-car-care'
import type { WeatherStores } from './weather-stores'

export type TraceCare = 'driven' | 'dug' | 'scraped' | 'gone'

/** Share of the places beside parked cars whose car has left, more after some calm days, and metres of snow between which that shows */
const left = { share: 0.2, calm: 0.2, days: 3, from: 0.1, to: 0.3 }

/** What was done to a car that shows on the ground beside it */
export function pickTraceCare({ spot: { chance, isGone }, stores }: { spot: CarSpot; stores: WeatherStores }): TraceCare | undefined {
  if (isGone) {
    const share = (left.share + left.calm * (1 - Math.exp(-stores.calmDays / left.days))) * MathUtils.smoothstep(stores.depths.openGround, left.from, left.to)
    return chance < share ? 'gone' : undefined
  }
  const care = pickCarCare({ chance, stores })
  return care === 'driven' || care === 'dug' || care === 'scraped' ? care : undefined
}
