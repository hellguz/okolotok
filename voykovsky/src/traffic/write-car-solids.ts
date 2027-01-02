import type { SolidBox } from '../player/find-way-off'
import { carBodies } from './car-bodies'
import { carNumbers, carStride } from './car-numbers'
import type { CarTraffic } from './car-traffic'

/** Metres around the visitor within which cars can matter for a step */
const reach = 14
/** Boxes that are used again at each call; more cars are never that close */
const boxes: SolidBox[] = Array.from({ length: 24 }, () => ({ x: 0, y: 0, z: 0, heading: 0, halfLength: 0, halfWidth: 0 }))

/** Adds the driving cars around a place to the things that stop the visitor */
export function writeCarSolids({ cars, numbers, near, out }: { cars: CarTraffic; numbers: Float32Array; near: { x: number; z: number }; out: SolidBox[] }) {
  let count = 0
  for (let car = 0; car < cars.capacity && count < boxes.length; car++) {
    if (cars.route[car] < 0 || Math.abs(cars.x[car] - near.x) > reach || Math.abs(cars.z[car] - near.z) > reach) continue
    const box = boxes[count++]
    const { halfLength, halfWidth } = carBodies[cars.body[car]]
    box.x = cars.x[car]
    box.y = numbers[car * carStride + carNumbers.place + 1]
    box.z = cars.z[car]
    box.heading = cars.heading[car]
    box.halfLength = halfLength
    box.halfWidth = halfWidth - 0.08
    out.push(box)
  }
}
