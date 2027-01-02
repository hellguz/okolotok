import { BufferAttribute, type BufferGeometry } from 'three/webgpu'
import { vehicleAtlasSize, vehicleSwatches, vehicleTiles } from '../geometry/vehicle-atlas'
import type { VehicleShape } from '../geometry/create-vehicle-shape'

/** Metres that corners may lie off the measures of a wheel */
const slack = 0.004
const tyreWidth = 0.24

/** Two numbers per corner of a vehicle: 1 on a front wheel, -1 on a rear wheel, 0 elsewhere; and 1 on the disc inside the tyre */
export function markWheels({ geometry, shape }: { geometry: BufferGeometry; shape: VehicleShape }) {
  const position = geometry.getAttribute('position')
  const uv = geometry.getAttribute('uv')
  const { radius, front, rear, arch } = shape.body.wheel
  const marks = new Float32Array(position.count * 2)
  for (let i = 0; i < position.count; i++) {
    const [u, v] = [uv.getX(i) * vehicleAtlasSize.width, uv.getY(i) * vehicleAtlasSize.height]
    const isDisc = isInTile(u, v)
    if (!isDisc && !isRubber(u, v)) continue
    const [x, y, z] = [position.getX(i), position.getY(i), Math.abs(position.getZ(i))]
    const axle = Math.abs(x - front) < Math.abs(x - rear) ? front : rear
    const outer = shape.sideAt(axle, radius + arch).z
    if (Math.hypot(x - axle, y - radius) > radius + slack || z > outer + 0.02 || z < outer - tyreWidth) continue
    marks[i * 2] = axle === front ? 1 : -1
    marks[i * 2 + 1] = isDisc ? 1 : 0
  }
  return new BufferAttribute(marks, 2)
}

function isInTile(u: number, v: number) {
  const { left, bottom, width, height } = vehicleTiles.wheel
  return u >= left && u <= left + width && v <= bottom && v >= bottom - height
}

function isRubber(u: number, v: number) {
  const rubber = vehicleSwatches.find(({ name }) => name === 'rubber')
  if (!rubber) throw new Error('The atlas has no rubber')
  return Math.abs(u - rubber.left - rubber.size / 2) < 2 && Math.abs(v - rubber.top - rubber.size / 2) < 2
}
