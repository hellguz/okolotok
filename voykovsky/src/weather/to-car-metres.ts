import type { CarSpot } from './car-spot'

/** Metres ahead of the middle of a car and to its right */
export function toCarMetres({ spot, x, z }: { spot: CarSpot; x: number; z: number }) {
  const [dx, dz] = [x - spot.x, z - spot.z]
  return { along: dx * spot.ahead.x + dz * spot.ahead.z, aside: dz * spot.ahead.x - dx * spot.ahead.z }
}
