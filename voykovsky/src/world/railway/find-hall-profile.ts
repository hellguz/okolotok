import type { Point2 } from '../area'
import type { HallBlock } from './railway'

/** Line of the underside of a roof from its near to its far edge: v and height */
export function findHallProfile({ v: [near, far], eaves, roof }: HallBlock): Point2[] {
  if (!roof) return []
  const { slope, overhang, crown } = roof
  const middle: Point2[] = crown?.map(([across, up]): Point2 => [near + across, eaves + up]) ?? [[(near + far) / 2, eaves + ((far - near) / 2) * slope]]
  return [[near - overhang, eaves - overhang * slope], ...middle, [far + overhang, eaves - overhang * slope]]
}
