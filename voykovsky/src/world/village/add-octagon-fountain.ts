import { Color } from 'three/webgpu'
import type { Spot } from '../street/spot'

const green = new Color('#2c6248')
const rim = new Color('#3b7a5c')
const inside = new Color('#5d7f78')
const water = new Color('#ffffff')

/** Low basin with eight straight sides, painted dark green all over, with nothing standing in it; street photos 172 to 200 m south of the platform */
export function addOctagonFountain(spot: Spot) {
  spot.round({ material: 'metal', profile: [[0.5, 2.62], [-0.15, 2.62]], sides: 8, colour: green })
  spot.round({ material: 'metal', profile: [[0.56, 2.36], [0.56, 2.7], [0.5, 2.7], [0.5, 2.62]], sides: 8, colour: rim })
  spot.round({ material: 'plaster', profile: [[0.06, 0.2], [0.06, 2.3], [0.56, 2.36]], sides: 8, colour: inside })
  spot.round({ material: 'pool', profile: [[0.2, 0.1], [0.2, 2.33]], sides: 8, colour: water })
}
