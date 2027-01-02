import type { Area } from './area'
import { deckHeight } from './deck-height'
import { groundHeight } from './ground-height'

/** Height a walker can step up without a ramp */
const stepUp = 0.7

/** Ground or bridge deck under a pair of feet: the highest one within reach, and without a height the highest one of all */
export function floorHeight({ area, x, z, feet = Infinity }: { area: Area; x: number; z: number; feet?: number }) {
  let floor = groundHeight({ area, x, z })
  for (const deck of area.street.decks) {
    const height = deckHeight({ deck, x, z })
    if (height !== null && height <= feet + stepUp) floor = Math.max(floor, height)
  }
  return floor
}
