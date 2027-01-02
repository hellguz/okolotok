import { parkedVehicles } from '../geometry/parked-vehicles'
import type { Point2 } from './area'
import type { ParkedCarData } from './create-parked-cars'

/** Corners of a parked car on the ground */
export function findCarCorners([x, z, angle, bodyIndex]: ParkedCarData['cars'][number]): Point2[] {
  const { length, width } = parkedVehicles[bodyIndex].body
  const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
  return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => {
    const [along, across] = [(i * length) / 2, (j * width) / 2]
    return [x + cos * along + sin * across, z - sin * along + cos * across]
  })
}
