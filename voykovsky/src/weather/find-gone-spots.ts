import { Matrix4 } from 'three/webgpu'
import type { CarSpot } from './car-spot'
import { fromCarMetres } from './from-car-metres'
import { toCarMetres } from './to-car-metres'

/** Metres between a car and the empty place in line with it or beside it */
const gap = { inLine: 1, beside: 0.8 }
/** Metres that other cars keep from an empty place, ahead and aside */
const room = { along: 0.5, aside: 0.35 }
const square = 12

/** Places beside parked cars where one more would fit: cars stood there and may have left. Whether the ground there is one for cars is seen later, from its snow */
export function findGoneSpots(spots: CarSpot[]): CarSpot[] {
  const squares = new Map<string, CarSpot[]>()
  const add = (spot: CarSpot) => {
    const key = `${Math.floor(spot.x / square)},${Math.floor(spot.z / square)}`
    squares.set(key, [...(squares.get(key) ?? []), spot])
  }
  spots.forEach(add)
  return spots.flatMap((spot) => {
    const { min, max } = spot.box
    const [long, wide] = [max.x - min.x + gap.inLine, max.z - min.z + gap.beside]
    const hasRow = findNear({ squares, spot }).some((other) => other !== spot && isBeside({ spot, other, wide }))
    // cars that stand side by side leave a place in the row, others one in line
    const tries = hasRow ? [[0, wide], [0, -wide]] : [[long, 0], [-long, 0]]
    const found = tries.map(([along, aside]) => move({ spot, along, aside })).find((place) => !findNear({ squares, spot: place }).some((other) => overlaps({ place, other })))
    if (!found) return []
    add(found)
    return [found]
  })
}

function move({ spot, along, aside }: { spot: CarSpot; along: number; aside: number }): CarSpot {
  const { x, z } = fromCarMetres({ spot, along, aside })
  const matrix = new Matrix4().copy(spot.matrix).setPosition(x, spot.matrix.elements[13], z)
  // another value than that of the car beside it, but always the same
  return { ...spot, x, z, matrix, chance: (spot.chance * 11.3) % 1, isGone: true }
}

function isBeside({ spot, other, wide }: { spot: CarSpot; other: CarSpot; wide: number }) {
  const { along, aside } = toCarMetres({ spot, x: other.x, z: other.z })
  return Math.abs(along) < 1.5 && Math.abs(aside) < wide * 1.6
}

function overlaps({ place, other }: { place: CarSpot; other: CarSpot }) {
  const { along, aside } = toCarMetres({ spot: place, x: other.x, z: other.z })
  const turned = Math.abs(place.ahead.x * other.ahead.x + place.ahead.z * other.ahead.z)
  const [long, wide] = [place.box.max.x - place.box.min.x, place.box.max.z - place.box.min.z]
  const its = { long: other.box.max.x - other.box.min.x, wide: other.box.max.z - other.box.min.z }
  const reach = { along: (long + its.long * turned + its.wide * (1 - turned)) / 2 + room.along, aside: (wide + its.wide * turned + its.long * (1 - turned)) / 2 + room.aside }
  return Math.abs(along) < reach.along && Math.abs(aside) < reach.aside
}

function findNear({ squares, spot: { x, z } }: { squares: Map<string, CarSpot[]>; spot: CarSpot }) {
  const [i, j] = [Math.floor(x / square), Math.floor(z / square)]
  return [-1, 0, 1].flatMap((a) => [-1, 0, 1].flatMap((b) => squares.get(`${i + a},${j + b}`) ?? []))
}
