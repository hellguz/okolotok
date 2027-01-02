import type { Background } from '../background/background'
import { config } from '../config'
import { parkedVehicles } from '../geometry/parked-vehicles'
import type { VehiclePixels } from '../materials/create-vehicle-maps'
import { isNear, type Circle } from '../preview/is-near'
import type { ParkedCarData } from './create-parked-cars'

/** Pixels of the textures by the index of the vehicle type */
export type ParkedCarPixels = Map<number, VehiclePixels>

/** Vehicles painted at the same time: each needs much memory for a moment, and the start waits for the last of them */
const together = 2

/** Paint the textures of all types that stand in the circles or drive through the place, beside the page, in two rows of one after the other */
export async function paintParkedCars({ background, data, circles, driving = [] }: { background: Background; data: ParkedCarData; circles?: Circle[]; /** Bodies that drive here, painted even if none of them is parked */ driving?: number[] }): Promise<ParkedCarPixels> {
  const parked = data.cars.filter(([x, z]) => isNear({ circles, points: [[x, z]] })).map((entry) => entry[3])
  const types = [...new Set([...parked, ...driving])]
  const rows = Array.from({ length: Math.min(together, types.length) }, (_, row) => types.filter((_, i) => i % together === row))
  const painted = await Promise.all(rows.map(async (row) => {
    const pictures = await background.run('vehicles', { bodies: row.map((type) => parkedVehicles[type].body), isHalf: config.picture.halvesVehicles })
    return row.map((type, i): [number, VehiclePixels] => [type, pictures[i]])
  }))
  return new Map(painted.flat())
}
