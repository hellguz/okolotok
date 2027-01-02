import { growBareTree } from './grow-bare-tree'
import { meshBareTree } from './mesh-bare-tree'
import type { TreeSpecies } from './tree-species'

export type GrownBareTree = ReturnType<typeof generateBareTree>

/** Grow one tree without leaves and mesh it for every detail level; the same seed fits the tree with leaves */
export function generateBareTree({ species, height, seed, hasFineTwigs }: { species: TreeSpecies; height: number; seed: number; hasFineTwigs: boolean }) {
  const { habit } = species
  if (!habit) throw new Error('This species keeps its leaves')
  return meshBareTree({ branches: growBareTree({ species, habit, height, seed }), species, habit, height, hasFineTwigs })
}
