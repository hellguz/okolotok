import type { Node } from 'three/webgpu'
import { cameraPosition, uniformArray } from 'three/tsl'
import { config } from '../config'
import { farTreeReach } from './far-tree-reach'
import { treeSpecies } from './tree-species'

/** Sine of the angle over which pictures give way to real trees for a camera high above them */
export const tilting = 0.05

/** Pictures of leafy trees are whole at this share, and leaves begin to go at the rest of it to 1: both together would close the gaps in a crown, and neither would open it */
export const pictureIn = 0.6

/** For each species 1 once its pictures are drawn, 0 while real trees stand in for them */
export const farTreesReady = { array: Object.keys(treeSpecies).map(() => 0) }
const ready = uniformArray<'float'>(farTreesReady.array, 'float')

/** How far the picture of a tree has taken over from the real one, 0-1, by the distance of its foot and how steeply the camera looks at it; species is its number */
export function findPictureShare({ place, species }: { place: Node<'vec3'>; species: Node<'int'> }): Node<'float'> {
  const { start, end } = farTreeReach()
  const way = place.sub(cameraPosition)
  const distance = way.length()
  const steep = way.y.abs().div(distance.max(0.1))
  return distance.sub(start).div(end - start).clamp().mul(steep.sub(config.farTrees.steepest).div(-tilting).clamp()).mul(ready.element(species))
}
