import type { Face } from '../geometry/face'
import type { Area } from './area'
import { groundHeight } from './ground-height'

/** Ground level just outside a wall */
export function groundAt({ area, face }: { area: Area; face: Face }, u: number) {
  const { x, z } = face.point(u, 0, 0.5)
  return groundHeight({ area, x, z })
}
