import { findLeafBox } from './find-leaf-box'
import { growSkeleton } from './grow-skeleton'
import { meshTree } from './mesh-tree'
import type { TreeSpecies } from './tree-species'

export type GrownTree = ReturnType<typeof generateTree>

/** Grow one tree skeleton of the given height and mesh it for every detail level */
export function generateTree({ species, height, seed, fitsCards, hasClose }: { species: TreeSpecies; height: number; seed: number; fitsCards?: boolean; hasClose?: boolean }) {
  // the skeleton hands on a species of its own, which the boxes do not know
  const boxes = fitsCards ? { spray: findLeafBox({ species, kind: 'spray' }), clump: findLeafBox({ species, kind: 'clump' }) } : undefined
  return meshTree({ height, boxes, hasClose, ...growSkeleton({ species, height, seed }) })
}
