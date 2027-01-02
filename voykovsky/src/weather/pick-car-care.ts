import { findCarShares } from './find-car-shares'
import type { WeatherStores } from './weather-stores'

/** Makes two values of the one random value of a car: how much it is used, and how firmly snow holds on it. The shader reads them too, see find-car-cover.ts */
export const carCare = { uses: 5.7, usesFrom: 0.1, spread: 7.3, holds: 0.4, slab: 0.7 }

export type CarCare = 'driven' | 'dug' | 'scraped' | 'holds' | 'slab' | 'bare'

/** What happened to the snow on a car, by its random value: driven lately, dug out with walls of snow around it, scraped, or left alone; then its snow is whole, half slid off as a slab or slid off where it slides at all */
export function pickCarCare({ chance, stores }: { chance: number; stores: WeatherStores }): CarCare {
  const { driven, dug, scraped } = findCarShares(stores)
  const use = (chance * carCare.uses + carCare.usesFrom) % 1
  if (use < driven) return 'driven'
  if (use < dug) return 'dug'
  if (use < scraped) return 'scraped'
  const rest = (chance * carCare.spread) % 1
  if (rest < carCare.holds) return 'holds'
  return rest < carCare.slab ? 'slab' : 'bare'
}
