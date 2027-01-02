import { leafBoxes, type LeafBox } from './leaf-boxes'
import { treeSpecies, type TreeSpecies } from './tree-species'

/** The part of a leaf picture that the cards of a species show where config.trees.fitsCards is set */
export function findLeafBox({ species, kind }: { species: TreeSpecies; kind: 'spray' | 'clump' }): LeafBox {
  const name = Object.keys(treeSpecies).find((name) => treeSpecies[name] === species)
  const boxes = name === undefined ? undefined : leafBoxes[name]
  if (!boxes) throw new Error(`No leaf boxes are known for ${name ?? 'this species'}`)
  return boxes[kind]
}
