import { pickTrunkRadius } from '../trees/pick-trunk-radius'
import type { TreeKind } from '../trees/plan-forest'
import { treeSpecies } from '../trees/tree-species'
import type { Trunk } from './trunk'

/** How much wider trunks are in their lowest metre, beside the flare of their roots, see grow-bare-tree.ts */
const buttSwell = 0.14

/** The trunks of all trees with a single stem, as thick as they are drawn */
export function listTrunks(kinds: TreeKind[]): Trunk[] {
  return kinds.flatMap(({ name, height, seed, trees }) => {
    const species = treeSpecies[name]
    if (species.stems > 1) return []
    const radius = pickTrunkRadius({ species, height, seed })
    return trees.map(({ position: { x, z }, matrix: { elements } }) => {
      const wide = Math.hypot(elements[0], elements[2])
      const tall = elements[5]
      return { x, z, foot: radius * (1 + species.rootFlare + buttSwell) * wide, radius: radius * (1 + buttSwell) * wide, narrows: radius * 1.1 * tall, leanX: elements[4] / tall, leanZ: elements[6] / tall, roots: { radius: species.habit ? species.trunkRadius : radius, turn: Math.atan2(-elements[2], elements[0]), tall } }
    })
  })
}
