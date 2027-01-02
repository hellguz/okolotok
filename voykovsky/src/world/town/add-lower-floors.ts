import type { Face } from '../../geometry/face'
import type { Area } from '../area'
import { groundAt } from '../ground-at'
import { findStreetLevel } from './find-street-level'

/** Bare foot that a wall may show, usual height of a storey below the ground floor and the highest plinth of a lower storey */
const limits = { bare: 1.6, storey: 3.6, plinth: 0.8 }
const samples = [0, 0.25, 0.5, 0.75, 1]

/** Storeys below the ground floor where a wall stands on lower ground than the highest side of its house; floors hold world heights, street is the level one enters at the lowest place */
export function addLowerFloors({ area, face, floors, plinth }: { area: Area; face: Face; floors: number[]; plinth: number }) {
  const lowest = Math.min(...samples.map((share) => groundAt({ area, face }, face.length * share)))
  const bare = floors[0] - lowest
  if (bare - plinth < limits.bare) return { floors, lower: 0, street: 0 }
  const lower = Math.max(Math.round(bare / limits.storey), 1)
  const foot = lowest + Math.min(plinth, limits.plinth)
  const added = Array.from({ length: lower }, (_, i) => foot + ((floors[0] - foot) * i) / lower)
  const all = [...added, ...floors]
  return { floors: all, lower, street: findStreetLevel({ floors: all, lower, ground: lowest }) }
}
