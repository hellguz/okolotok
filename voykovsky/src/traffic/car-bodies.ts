import { parkedVehicles } from '../geometry/parked-vehicles'
import { local } from '../place/local'

/** Bodies in the order of parkedVehicles: half length and width with mirrors, how often each is seen in Moscow traffic, and how far the body leans */
const inMoscow = [
  { halfLength: 2.075, halfWidth: 0.88, share: 0.17, lean: 1 },
  { halfLength: 2.34, halfWidth: 0.9, share: 0.29, lean: 0.9 },
  { halfLength: 2.3, halfWidth: 0.935, share: 0.33, lean: 1.2 },
  { halfLength: 2.475, halfWidth: 0.965, share: 0.06, lean: 1.2 },
  { halfLength: 2.31, halfWidth: 0.9, share: 0.05, lean: 0.95 },
  { halfLength: 1.81, halfWidth: 0.82, share: 0.05, lean: 1.1 },
  { halfLength: 2.675, halfWidth: 1, share: 0.05, lean: 1.3 },
  { halfLength: 1.985, halfWidth: 0.86, share: 0, lean: 1 },
  { halfLength: 2.26, halfWidth: 0.89, share: 0, lean: 0.95 },
  { halfLength: 2.2, halfWidth: 0.9, share: 0, lean: 1.2 },
  { halfLength: 2.06, halfWidth: 0.81, share: 0, lean: 1.3 },
  { halfLength: 2.125, halfWidth: 0.85, share: 0, lean: 1.1 },
  { halfLength: 2.17, halfWidth: 0.91, share: 0, lean: 1.2 },
  { halfLength: 2.675, halfWidth: 1, share: 0, lean: 1.35 },
  { halfLength: 2.18, halfWidth: 0.97, share: 0, lean: 1.4 },
]

/** The same bodies with their shares in the traffic of the place; a body without a share is never picked */
export const carBodies = inMoscow.map((body, i) => ({ ...body, share: findShare(i) }))

/** Numbers of the bodies that drive in this place */
export const drivenBodies = carBodies.flatMap(({ share }, i) => (share > 0 ? [i] : []))

/** A body keeps its share unless others stand in for it, and gets that of the bodies it stands in for */
function findShare(index: number) {
  const { standIns } = local.cars
  const { name } = parkedVehicles[index]
  const own = standIns[name] ? 0 : inMoscow[index].share
  return parkedVehicles.reduce((sum, { name: usual }, i) => sum + inMoscow[i].share * (standIns[usual]?.[name] ?? 0), own)
}
