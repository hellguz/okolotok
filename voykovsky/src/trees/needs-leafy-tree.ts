import type { Foliage } from './find-foliage'
import { needsBareTree } from './needs-bare-tree'
import type { TreeSpecies } from './tree-species'

/** Whether anything of the tree with leaves shows with this foliage; not on a leafless day */
export function needsLeafyTree({ species, foliage }: { species: TreeSpecies; foliage: Foliage }) {
  return !needsBareTree({ species, foliage }) || foliage.share > 0
}
