import { Box3 } from 'three/webgpu'
import type { CarSpot } from './car-spot'
import type { CarGroup } from './plan-car-snow'

/** Every parked car as a spot on the ground */
export function listCarSpots(groups: CarGroup[]): CarSpot[] {
  return groups.flatMap(({ geometry, places, chances }) => {
    geometry.computeBoundingBox()
    const box = geometry.boundingBox ?? new Box3()
    return places.map((matrix, i) => {
      const { elements } = matrix
      return { x: elements[12], z: elements[14], box, matrix, ahead: { x: elements[0], z: elements[2] }, chance: chances[i], isGone: false }
    })
  })
}
