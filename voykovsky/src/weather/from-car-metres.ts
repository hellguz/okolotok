import type { CarSpot } from './car-spot'

/** Place on the ground from metres ahead of the middle of a car and to its right */
export function fromCarMetres({ spot, along, aside }: { spot: CarSpot; along: number; aside: number }) {
  const { x, z, ahead } = spot
  return { x: x + along * ahead.x - aside * ahead.z, z: z + along * ahead.z + aside * ahead.x }
}
