import { findCarShares } from './find-car-shares'
import { snowPlaces } from './snow-places'
import type { WeatherStores } from './weather-stores'

/** Change that can be seen: metres, and the share of the snow that was there */
const seen = { metres: 0.004, share: 0.07 }
/** Share of the cars that may be cleared or snowed in later than it happens */
const fewCars = 0.03
const places = Object.keys(snowPlaces)

/** Whether snow has grown, slid or melted so much that its shapes have to be made again */
export function hasNewDepth({ before, now }: { before: WeatherStores; now: WeatherStores }) {
  if (isOther(before.bank, now.bank)) return true
  const [had, has] = [findCarShares(before), findCarShares(now)]
  if (Math.abs(had.dug - has.dug) > fewCars || Math.abs(had.driven - has.driven) > fewCars) return true
  for (const place of places) if (isOther(readDepth(before.depths, place), readDepth(now.depths, place)) || isOther(readDepth(before.slid, place), readDepth(now.slid, place))) return true
  return false
}

function readDepth(depths: Record<string, number>, place: string) {
  return depths[place]
}

function isOther(before: number, now: number) {
  // the last snow has to go as well
  return Math.abs(now - before) > seen.metres + Math.max(before, now) * seen.share || (before > 0) !== (now > 0)
}
