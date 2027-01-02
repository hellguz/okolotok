import { Color } from 'three/webgpu'
import { parkedVehicles } from '../geometry/parked-vehicles'
import { local } from '../place/local'
import { paints } from '../world/create-parked-cars'
import { carNumbers } from './car-numbers'

const { colours: shares, taxis } = local.cars
const taxi = 11
/** Numbers of the bodies that taxis have, and of closed vans, mostly white */
const taxiBodies = findBodies(taxis.bodies)
const vans = findBodies(['van', 'delivery-van'])
const whiteVans = 0.6
const colours = paints.map(({ colour }) => new Color(colour))

/** Writes colour and metallic share of a car, which follow from its body and its random number alone */
export function paintCar({ body, chance, numbers, at }: { body: number; chance: number; numbers: Float32Array; at: number }) {
  const paint = pickPaint({ body, kind: (chance * 97) % 1, pick: (chance * 389) % 1 })
  const { r, g, b } = colours[paint]
  const shade = 0.88 + ((chance * 53) % 1) * 0.24
  numbers[at + carNumbers.paint] = r * shade
  numbers[at + carNumbers.paint + 1] = g * shade
  numbers[at + carNumbers.paint + 2] = b * shade
  numbers[at + carNumbers.finish] = paints[paint].metallic
  numbers[at + carNumbers.finish + 3] = chance
}

function pickPaint({ body, kind, pick }: { body: number; kind: number; pick: number }) {
  if (vans.includes(body) && kind < whiteVans) return 0
  if (taxiBodies.includes(body) && kind < taxis.share) return taxi
  let left = pick
  for (let i = 0; i < shares.length; i++) {
    left -= shares[i]
    if (left <= 0) return i
  }
  return 0
}

function findBodies(names: string[]) {
  return names.map((name) => {
    const index = parkedVehicles.findIndex((vehicle) => vehicle.name === name)
    if (index < 0) throw new Error(`There is no car ${name}`)
    return index
  })
}
