import { Color, Vector3 } from 'three/webgpu'
import type { Area } from '../area'
import { groundHeight } from '../ground-height'
import { Spot } from '../street/spot'
import type { StreetParts } from '../street/street-parts'
import type { Railway, RailwaySwitch } from './railway'

const timber = new Color('#40352b')
const concrete = new Color('#9b968d')
const machine = new Color('#53585a')
const lid = new Color('#6b7072')
const iron = new Color('#4a3a30')
const steel = new Color('#a9adb0')
const gauge = 0.76

/** Long bearers, the motor beside the blades with its rods, the frog and the check rails opposite it */
export function addSwitch({ area, railway, parts, place }: { area: Area; railway: Railway; parts: StreetParts; place: RailwaySwitch }) {
  for (const [x, z, angle, half] of place.bearers) {
    const spot = new Spot({ parts, origin: new Vector3(x, groundHeight({ area, x, z }), z), angle })
    spot.box({ material: 'deck', min: [-0.125, 0.05, -half], max: [0.125, 0.19, half], colour: place.isWood ? timber : concrete })
  }
  const [x, z] = place.at
  const spot = new Spot({ parts, origin: new Vector3(x, groundHeight({ area, x, z }), z), angle: place.angle })
  addMachine({ spot, side: -place.hand })
  addFrog({ area, railway, parts, place })
}

function addMachine({ spot, side }: { spot: Spot; side: number }) {
  const [near, far] = [side * 1.5, side * 2.25].sort((a, b) => a - b)
  spot.box({ material: 'metal', min: [-0.42, 0.14, near], max: [0.42, 0.36, far], colour: machine })
  spot.box({ material: 'metal', min: [-0.45, 0.36, near - 0.03], max: [0.45, 0.42, far + 0.03], colour: lid })
  spot.box({ material: 'metal', min: [-0.62, 0.15, side * 1.66 - 0.05], max: [0.62, 0.21, side * 1.66 + 0.05], colour: iron })
  // rods run under the rails from the motor to the far blade
  for (const u of [-0.14, 0.12]) spot.tube({ material: 'metal', path: [[u, 0.225, side * 1.5], [u, 0.225, -side * 0.72]], radii: [0.018, 0.018], sides: 5, colour: iron })
}

function addFrog({ area, railway: { railTop }, parts, place: { frog: [x, z], angle, hand } }: { area: Area; railway: Railway; parts: StreetParts; place: RailwaySwitch }) {
  const spot = new Spot({ parts, origin: new Vector3(x, groundHeight({ area, x, z }), z), angle })
  spot.slab({ material: 'metal', outline: [[-0.9, 0.2], [1.6, 0.2], [1.6, railTop - 0.012], [-0.9, railTop - 0.012]], from: -0.11, to: 0.11, colour: iron })
  // the check rail keeps the wheels off the point; it stands inside the opposite rail
  const inner = -hand * (gauge * 2 - 0.045)
  for (const w of [inner, hand * (gauge * 2 - 0.045)]) {
    spot.tube({ material: 'metal', path: [[-1.9, railTop - 0.03, w + Math.sign(w) * -0.05], [-1.3, railTop - 0.02, w], [1.3, railTop - 0.02, w], [1.9, railTop - 0.03, w + Math.sign(w) * -0.05]], radii: [0.028, 0.028, 0.028, 0.028], sides: 5, colour: steel })
  }
}
