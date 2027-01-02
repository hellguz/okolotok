import { BufferGeometry, DynamicDrawUsage, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, type BufferAttribute, type Material } from 'three/webgpu'
import type { Sight } from '../culling/sight'
import type { Environment } from '../environment/environment'
import { parkedVehicles } from '../geometry/parked-vehicles'
import { VehicleModel } from '../geometry/vehicle-model'
import type { createVehicleMaps } from '../materials/create-vehicle-maps'
import { moversSeen } from '../rendering/movers-seen'
import type { Steps } from '../weather/steps'
import { carBodies } from './car-bodies'
import { carNumbers, carStride } from './car-numbers'
import type { CarTraffic } from './car-traffic'
import { createMovingVehicleMaterials } from './create-moving-vehicle-materials'
import { markWheels } from './mark-wheels'

/** Metres up to which each detail is drawn, and how many cars it holds */
const details = [{ detail: 'near', reach: 13, room: 32 }, { detail: 'middle', reach: 42, room: 96 }, { detail: 'far', reach: Infinity, room: 256 }] as const
/** Size of the numbers in the shader */
const sizes = { place: 4, before: 4, lean: 4, wheels: 4, paint: 3, finish: 4, lamps: 4, look: 2 }
/** Bodies that drive without windows behind the cab */
const closed = ['van', 'delivery-van', 'bonnet-van']
const radius = 2.9
const height = 2.9

interface Level { mesh: Mesh<InstancedBufferGeometry>; buffer: InstancedInterleavedBuffer; numbers: Float32Array; reach: number; room: number; count: number }

/** Draws the driving cars: one mesh for each body and detail, and only those that are in the picture and not behind houses. Empty until fill() has been gone through */
export class MovingCars extends Group {
  /** Outline of each body for its shadow; empty where the place has no such cars */
  readonly outlines: BufferGeometry[] = []
  private readonly fleets: Level[][] = []
  private readonly box = { west: 0, east: 0, bottom: 0, top: 0, north: 0, south: 0 }
  private readonly cylinder = { x: 0, z: 0, radius, top: 0 }

  constructor() {
    super()
    this.name = 'moving cars'
  }

  /** Makes the meshes of all bodies, one after the other; the shapes are those of the parked cars wherever such a one stands in the area */
  *fill({ maps, environment }: { maps: Map<number, ReturnType<typeof createVehicleMaps>>; environment: Environment }): Steps<void> {
    for (const [i, { name, body, builds }] of parkedVehicles.entries()) {
      const fleet: Level[] = []
      this.fleets.push(fleet)
      if (carBodies[i].share === 0) {
        this.outlines.push(new BufferGeometry())
        continue
      }
      const own = maps.get(i)
      if (!own) throw new Error(`The textures of the ${name} have not been painted`)
      // vans drive closed, minibuses with windows
      const build = builds.find(({ hasRearGlass }) => hasRearGlass === !closed.includes(name)) ?? builds[0]
      const model = VehicleModel.of({ body, build })
      const { close, distant } = createMovingVehicleMaterials({ maps: own, shape: model.shape, build, environment })
      for (const { detail, reach, room } of details) {
        yield
        const geometry = model.take(detail)
        if (detail === 'far') this.outlines.push(geometry)
        fleet.push(this.addLevel({ geometry, wheel: markWheels({ geometry, shape: model.shape }), material: detail === 'far' ? distant : close, reach, room }))
      }
    }
  }

  /** Call once per picture with the numbers of CarPoses; notes in cars.seen which are in the picture */
  update({ cars, numbers, sight }: { cars: CarTraffic; numbers: Float32Array; sight: Sight }) {
    for (const fleet of this.fleets) for (const level of fleet) level.count = 0
    let seen = 0
    for (let car = 0; car < cars.capacity; car++) {
      cars.seen[car] = 0
      if (cars.route[car] < 0 || !this.isInSight({ at: car * carStride, numbers, sight })) continue
      cars.seen[car] = 1
      seen++
      this.sort({ fleet: this.fleets[cars.body[car]], distance: sight.distanceToCell(this.box), at: car * carStride, numbers })
    }
    moversSeen.cars = this.parent && this.visible ? seen : 0
    for (const fleet of this.fleets) for (const level of fleet) show(level)
  }

  /** While no cars drive, nothing of them is drawn */
  hide() {
    for (const fleet of this.fleets) for (const { mesh } of fleet) mesh.visible = false
    moversSeen.cars = 0
  }

  private isInSight({ at, numbers, sight }: { at: number; numbers: Float32Array; sight: Sight }) {
    const { box, cylinder } = this
    const [x, y, z] = [numbers[at], numbers[at + 1], numbers[at + 2]]
    box.west = x - radius
    box.east = x + radius
    box.north = z - radius
    box.south = z + radius
    box.bottom = y
    box.top = y + height
    if (!sight.framesCell(box)) return false
    cylinder.x = x
    cylinder.z = z
    cylinder.top = y + height
    return !sight.hidesCylinder(cylinder)
  }

  private sort({ fleet, distance, at, numbers }: { fleet: Level[]; distance: number; at: number; numbers: Float32Array }) {
    for (const level of fleet) {
      if (distance >= level.reach || level.count === level.room) continue
      const to = level.count++ * carStride
      for (let i = 0; i < carStride; i++) level.numbers[to + i] = numbers[at + i]
      return
    }
  }

  private addLevel({ geometry, wheel, material, reach, room }: { geometry: BufferGeometry; wheel: BufferAttribute; material: Material; reach: number; room: number }): Level {
    const numbers = new Float32Array(room * carStride)
    const buffer = new InstancedInterleavedBuffer(numbers, carStride)
    buffer.setUsage(DynamicDrawUsage)
    const own = new InstancedBufferGeometry()
    own.setIndex(geometry.index)
    for (const name of ['position', 'normal', 'uv']) own.setAttribute(name, geometry.getAttribute(name))
    own.setAttribute('wheel', wheel)
    own.setAttribute('place', new InterleavedBufferAttribute(buffer, sizes.place, carNumbers.place))
    own.setAttribute('before', new InterleavedBufferAttribute(buffer, sizes.before, carNumbers.before))
    own.setAttribute('lean', new InterleavedBufferAttribute(buffer, sizes.lean, carNumbers.lean))
    own.setAttribute('wheels', new InterleavedBufferAttribute(buffer, sizes.wheels, carNumbers.wheels))
    own.setAttribute('paint', new InterleavedBufferAttribute(buffer, sizes.paint, carNumbers.paint))
    own.setAttribute('finish', new InterleavedBufferAttribute(buffer, sizes.finish, carNumbers.finish))
    own.setAttribute('lamps', new InterleavedBufferAttribute(buffer, sizes.lamps, carNumbers.lamps))
    own.setAttribute('look', new InterleavedBufferAttribute(buffer, sizes.look, carNumbers.look))
    // one until the first picture, so that the shaders are made with the others
    own.instanceCount = 1
    const mesh = new Mesh(own, material)
    mesh.frustumCulled = false
    mesh.castShadow = false
    mesh.receiveShadow = true
    this.add(mesh)
    return { mesh, buffer, numbers, reach, room, count: 0 }
  }
}

function show({ mesh, buffer, count }: Level) {
  mesh.visible = count > 0
  if (count === 0) return
  mesh.geometry.instanceCount = count
  buffer.clearUpdateRanges()
  buffer.addUpdateRange(0, count * carStride)
  buffer.needsUpdate = true
}
