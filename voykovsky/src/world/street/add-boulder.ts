import { scatter } from '../scatter'
import { addOutcrop } from './add-outcrop'
import { addRock } from './add-rock'
import type { Spot } from './spot'

/** From this length on a stone is bedrock that breaks out of the ground */
const outcropFrom = 2

/** Rock with split faces, half sunk in the ground; design is its length in metres */
export function addBoulder(spot: Spot, design = 1) {
  if (design >= outcropFrom) return addOutcrop({ spot, size: design })
  const seed = Math.abs(Math.round(spot.origin.x * 31 + spot.origin.z * 17))
  addRock({ spot, rock: { seed, middle: [0, 0], half: [design * 0.58, design * (0.42 + scatter(seed, 60) * 0.16), design * (0.38 + scatter(seed, 61) * 0.14)], turn: 0 } })
}
