import { Color, Vector3 } from 'three/webgpu'
import type { Area, SportsGround } from '../area'
import { groundHeight } from '../ground-height'
import { Spot, type Point3 } from './spot'
import type { StreetParts } from './street-parts'

const steel = new Color('#5c6468')
const board = new Color('#dfe2e0')
const orange = new Color('#c9512b')
/** Metres from the end of the court to the post, and from the post to the board */
const [inset, arm] = [0.4, 1.4]
const [ringHeight, ringRadius] = [3.05, 0.225]

/** A basket at both ends of a court */
export function addHoops({ area, parts, ground: { x, z, dx, dz, length } }: { area: Area; parts: StreetParts; ground: SportsGround }) {
  for (const side of [-1, 1]) {
    const reach = side * (length / 2 - inset)
    const [px, pz] = [x + dx * reach, z + dz * reach]
    const spot = new Spot({ parts, origin: new Vector3(px, groundHeight({ area, x: px, z: pz }), pz), angle: Math.atan2(-dx * side, -dz * side) })
    spot.box({ material: 'metal', min: [-0.06, -0.3, -0.06], max: [0.06, 3.3, 0.06], colour: steel })
    spot.box({ material: 'metal', min: [-0.05, 3.2, 0], max: [0.05, 3.3, arm], colour: steel })
    spot.tube({ material: 'metal', path: [[0, 2.5, 0], [0, 3.2, arm * 0.7]], radii: [0.03, 0.03], sides: 6, colour: steel })
    spot.box({ material: 'metal', min: [-0.9, 2.9, arm], max: [0.9, 3.95, arm + 0.03], colour: board })
    const ring = Array.from({ length: 13 }, (_, i): Point3 => [Math.sin((i * Math.PI) / 6) * ringRadius, ringHeight, arm + 0.18 + ringRadius - Math.cos((i * Math.PI) / 6) * ringRadius])
    spot.tube({ material: 'metal', path: ring, radii: ring.map(() => 0.012), sides: 5, colour: orange })
  }
}
