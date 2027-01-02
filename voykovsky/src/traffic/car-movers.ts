import { Mesh, Object3D, type BufferGeometry, type Vector3 } from 'three/webgpu'
import { parkedVehicles } from '../geometry/parked-vehicles'
import type { Mover, MoverBody, MoverLampSet } from '../movers/mover'
import type { Movers } from '../movers/movers'
import { carNumbers, carStride } from './car-numbers'
import type { CarTraffic } from './car-traffic'

/** Cars that are registered at once: more than have shadows, so that the next ones are ready */
const places = 24
/** Metres from which on a car gets a place and loses it, and that another one has to be nearer to take it over */
const reach = { gets: 105, loses: 115, loyalty: 10 }
const none = -1

interface Place { object: Object3D; caster: Mesh; body: MoverBody; lamps: MoverLampSet; tail: { x: number; y: number }; mover: Mover; car: number; generation: number; distance: number }

/** Lends the shadows, the shade below and the light on the road, which movers give to single objects, to the nearest of the driving cars */
export class CarMovers {
  private readonly places: Place[]
  private readonly outlines: BufferGeometry[]
  private readonly placeOf: Int16Array

  constructor({ movers, outlines, capacity }: { movers: Movers; outlines: BufferGeometry[]; capacity: number }) {
    this.outlines = outlines
    this.placeOf = new Int16Array(capacity).fill(none)
    this.places = Array.from({ length: places }, () => createPlace({ movers, outline: outlines[0] }))
  }

  /** Call once per picture before movers.update(), with the numbers of CarPoses */
  update({ cars, numbers, eye }: { cars: CarTraffic; numbers: Float32Array; eye: Vector3 }) {
    for (const place of this.places) this.check({ place, cars, numbers, eye })
    for (let car = 0; car < cars.capacity; car++) {
      if (cars.route[car] < 0 || this.placeOf[car] !== none) continue
      const distance = distanceTo({ car, numbers, eye })
      if (distance < reach.gets) this.lend({ car, cars, distance })
    }
    for (const place of this.places) if (place.car !== none) follow({ place, cars, numbers })
  }

  /** While no cars drive, none has shadows or light */
  clear() {
    for (const place of this.places) this.free(place)
  }

  private check({ place, cars, numbers, eye }: { place: Place; cars: CarTraffic; numbers: Float32Array; eye: Vector3 }) {
    if (place.car === none) return
    if (cars.route[place.car] >= 0 && cars.generation[place.car] === place.generation) place.distance = distanceTo({ car: place.car, numbers, eye })
    else place.distance = Infinity
    if (place.distance > reach.loses) this.free(place)
  }

  private lend({ car, cars, distance }: { car: number; cars: CarTraffic; distance: number }) {
    let farthest = this.places[0]
    for (const place of this.places) if (place.distance > farthest.distance) farthest = place
    if (farthest.distance < distance + reach.loyalty) return
    this.free(farthest)
    this.placeOf[car] = this.places.indexOf(farthest)
    farthest.car = car
    farthest.generation = cars.generation[car]
    farthest.distance = distance
    farthest.object.visible = true
    measure({ place: farthest, body: cars.body[car] })
    farthest.caster.geometry = this.outlines[cars.body[car]]
  }

  private free(place: Place) {
    if (place.car !== none) this.placeOf[place.car] = none
    place.car = none
    place.distance = Infinity
    place.object.visible = false
  }
}

function createPlace({ movers, outline }: { movers: Movers; outline: BufferGeometry }): Place {
  const object = new Object3D()
  // only its shape is read, it is never drawn itself
  const caster = new Mesh(outline)
  caster.visible = false
  object.add(caster)
  // the shadow is planned for the highest of all bodies
  const body = { follows: object, from: -2, to: 2, width: 1.8, height: 2.9 }
  const tail = { x: -2, y: 0.8 }
  const lamps: MoverLampSet = { follows: object, front: { x: 2, y: 0.65, gap: 0.6 }, tail, tone: 'warm' }
  const mover = movers.register({ object, casters: [caster], bodies: [body], lamps })
  object.visible = false
  return { object, caster, body, lamps, tail, mover, car: none, generation: 0, distance: Infinity }
}

function measure({ place: { body, lamps, tail }, body: number }: { place: Place; body: number }) {
  const { length, width, lamps: { front, rear } } = parkedVehicles[number].body
  body.from = -length / 2
  body.to = length / 2
  body.width = width
  lamps.front.x = length / 2
  lamps.front.y = (front.low + front.high) / 2
  lamps.front.gap = (front.inner + width / 2) / 2
  tail.x = -length / 2
  tail.y = (rear.low + rear.high) / 2
}

function follow({ place: { object, mover, car }, cars, numbers }: { place: Place; cars: CarTraffic; numbers: Float32Array }) {
  const at = car * carStride
  object.position.set(numbers[at + carNumbers.place], numbers[at + carNumbers.place + 1], numbers[at + carNumbers.place + 2])
  object.rotation.set(-numbers[at + carNumbers.lean + 1], numbers[at + carNumbers.place + 3], numbers[at + carNumbers.lean], 'YXZ')
  mover.isBraking = cars.isBraking(car)
}

function distanceTo({ car, numbers, eye }: { car: number; numbers: Float32Array; eye: Vector3 }) {
  const at = car * carStride + carNumbers.place
  return Math.hypot(numbers[at] - eye.x, numbers[at + 1] - eye.y, numbers[at + 2] - eye.z)
}
