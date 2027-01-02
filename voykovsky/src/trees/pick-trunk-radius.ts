import { createRandom } from '../geometry/create-random'
import type { TreeSpecies } from './tree-species'

/** Radius in metres of the trunk that grows from a seed: young trees have thinner ones, and thick old trunks stand next to thin ones of the same height */
export function pickTrunkRadius({ species, height, seed }: { species: TreeSpecies; height: number; seed: number }) {
  return species.trunkRadius * Math.pow(height / species.height, 1.15) * (0.82 + createRandom(seed)() * 0.5)
}
