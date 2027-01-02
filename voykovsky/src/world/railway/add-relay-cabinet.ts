import { Color, Vector3 } from 'three/webgpu'
import type { Area } from '../area'
import { groundHeight } from '../ground-height'
import { Spot } from '../street/spot'
import type { StreetParts } from '../street/street-parts'

const paint = new Color('#9ca2a1')
const dark = new Color('#4c5253')
const concrete = new Color('#98938a')

/** Steel cabinet with two doors on a concrete foot, for the relays of the signals */
export function addRelayCabinet({ area, parts, x, z, angle }: { area: Area; parts: StreetParts; x: number; z: number; angle: number }) {
  const spot = new Spot({ parts, origin: new Vector3(x, groundHeight({ area, x, z }), z), angle })
  spot.box({ material: 'plaster', min: [-0.62, -0.1, -0.3], max: [0.62, 0.3, 0.3], colour: concrete })
  spot.box({ material: 'metal', min: [-0.6, 0.3, -0.27], max: [0.6, 1.75, 0.27], colour: paint })
  spot.slab({ material: 'metal', outline: [[-0.68, 1.75], [0.68, 1.75], [0.68, 1.79], [0, 1.88], [-0.68, 1.79]], from: -0.34, to: 0.34, colour: paint })
  for (const side of [-1, 1]) {
    const [near, far] = [side * 0.012, side * 0.57].sort((a, b) => a - b)
    spot.box({ material: 'metal', min: [near, 0.36, 0.27], max: [far, 1.7, 0.29], colour: paint })
    spot.box({ material: 'metal', min: [side * 0.07 - 0.012, 0.95, 0.29], max: [side * 0.07 + 0.012, 1.12, 0.315], colour: dark })
    for (let k = 0; k < 5; k++) spot.box({ material: 'metal', min: [side * 0.3 - 0.13, 0.46 + k * 0.045, 0.29], max: [side * 0.3 + 0.13, 0.475 + k * 0.045, 0.297], colour: dark })
  }
}
