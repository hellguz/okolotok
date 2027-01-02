import type { Foliage } from './find-foliage'
import type { TreeSpecies } from './tree-species'

/** Share of the summer leaves from which they hide the branches so well that a leafless tree need not be drawn as well */
const leafyFrom = 0.5

/** Whether a species shows its leafless look with this foliage; conifers have none */
export function needsBareTree({ species, foliage }: { species: TreeSpecies; foliage: Foliage }) {
  return species.habit !== undefined && 1 - foliage.bare < leafyFrom
}
