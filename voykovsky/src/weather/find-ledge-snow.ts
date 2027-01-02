import type { Ledge } from './find-ledges'
import { findUnevenness } from './find-unevenness'
import type { WeatherStores } from './weather-stores'

/** Highest heap as a share of the width that carries it, and the metres on top of that to which frozen flakes hold on to each other in calm frost; wet snow has only the first */
const steepness = 0.75
const cling = 0.07
/** Highest heap as a share of the longer side: a cap on the tip of a bar is no column */
const slender = 1.3
/** Metres: widest rail or fence top, height of seats and tables above the ground, narrowest seat, and widest thing that is no roof */
const rail = 0.13
const seat = { low: 0.25, high: 0.9, width: 0.28 }
const roof = { width: 1.7, height: 1.8 }

/** Metres of snow on a narrow or small top; ground is the height of the ground below it */
export function findLedgeSnow({ ledge: [a, b, c], ground, stores: { depths, wetness } }: { ledge: Ledge; ground: number; stores: WeatherStores }) {
  const [long, wide] = [a.distanceTo(b), b.distanceTo(c)]
  const width = Math.min(long, wide)
  const above = a.y - ground
  if (width > roof.width) return above > roof.height ? depths.flatRoof : 0
  const metres = width < rail ? depths.fenceTop : width > seat.width && above > seat.low && above < seat.high ? depths.bench : depths.ledge
  const uneven = 0.8 + findUnevenness({ x: a.x, z: a.z }) * 0.22
  return Math.min(metres, width * steepness + cling * (1 - wetness) * uneven, Math.max(long, wide, width * steepness) * slender)
}
