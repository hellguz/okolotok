import type { Area } from '../world/area'
import { groundHeight } from '../world/ground-height'
import type { TreeSpecies } from './tree-species'

/** A lump of snow that fell off a bough: where it lies, and its radius in metres */
export interface FallenLoad { x: number; y: number; z: number; size: number }

/** Heaps below a tree, and the crumbs around each of them */
const heaps = { needles: 9, bare: 2 }
const crumbs = 5
/** Golden angle: spreads the heaps evenly */
const turn = 2.39996

/** Where the snow of a tree comes down once its boughs dump it: below the outer half of a conifer, close to the trunk of others, away from the road */
export function planFallenLoads({ area, x, z, radius, species }: { area: Area; x: number; z: number; radius: number; species: TreeSpecies }): FallenLoad[] {
  const isNeedled = species.leafShape === 'needle'
  return Array.from({ length: isNeedled ? heaps.needles : heaps.bare }, (_, i) => {
    const away = isNeedled ? radius * (0.55 + noise(x + i) * 0.5) : 0.7 + noise(x + i) * 0.8
    const angle = i * turn + noise(z) * 6
    const [middleX, middleZ] = [x + Math.cos(angle) * away, z + Math.sin(angle) * away]
    const size = (isNeedled ? 0.36 : 0.16) * (0.7 + noise(z + i * 3) * 0.7)
    return Array.from({ length: crumbs + 1 }, (_, k) => {
      const apart = k === 0 ? 0 : size * (0.6 + noise(x + i + k * 5) * 1.2)
      const place = { x: middleX + Math.cos(k * turn + i) * apart, z: middleZ + Math.sin(k * turn + i) * apart }
      return { ...place, y: groundHeight({ area, ...place }), size: k === 0 ? size : size * (0.2 + noise(z + i + k * 7) * 0.45) }
    })
  }).flat()
}

/** Repeatable value from 0 to 1 */
function noise(seed: number) {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return value - Math.floor(value)
}
