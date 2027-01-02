import type { Building } from '../world/area'
import type { Face } from '../geometry/face'
import type { SignWall } from '../world/sign-wall'
import type { WallSign, WindowTrade } from './sign-data'

/** Usual closing hours, for shops whose own are unknown */
const closing: Record<WindowTrade, number> = { food: 23, wine: 23, pharmacy: 22, clothes: 21, cafe: 23, flowers: 22, service: 20, goods: 21 }
/** Metres between a sign and the last window of a usual shop */
const reach = 5

/** Place for signs on one wall before its shop windows are known: between the windows of the ground floor and the sills above them */
export function createSignWall({ face, bottom, building, floor, top, signs }: { face: Face; top: number; bottom: number; building: Building; floor: number; signs: WallSign[] }): SignWall {
  // signs of a low building hang under its eaves
  const [low, high] = building.levels > 1 ? [-0.4, 0.75] : [-1.15, -0.3]
  return {
    face,
    bandLow: bottom + floor + low,
    bandHigh: bottom + floor + high,
    bandDepth: 0,
    top,
    fronts: [],
    panels: [],
    pipes: [],
    hasAwnings: signs.some(({ make }) => make === 'awning'),
    trades: signs.flatMap(({ at, window, windowReach = reach, hours, display }) => (window ? [{ u: face.length - at, reach: windowReach, window, until: hours ? findClosing(hours) : closing[window], display }] : [])),
  }
}

/** Shops that stay open past midnight count as never closing */
function findClosing([from, to]: [number, number, number]) {
  return to <= from ? 24 : Math.min(to, 24)
}
