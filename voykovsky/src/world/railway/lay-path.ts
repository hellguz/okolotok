import { Vector3 } from 'three/webgpu'
import type { Area } from '../area'
import { groundHeight } from '../ground-height'

/** Points of the map lifted to a height above the ground */
export function layPath({ area, points, lift }: { area: Area; points: number[][]; lift: number }) {
  return points.map(([x, z]) => new Vector3(x, groundHeight({ area, x, z }) + lift, z))
}
