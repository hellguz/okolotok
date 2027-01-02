import { Color, Vector3 } from 'three/webgpu'
import type { Area } from '../area'
import type { StreetParts } from '../street/street-parts'
import { layPath } from './lay-path'
import type { Railway, RailwayWire } from './railway'

const copper = new Color('#3b3029')
const bronze = new Color('#46403a')
const pieces = 10
/** Share of the height that is left between both wires in the middle of a span */
const least = 0.38

/** Contact wire and the one above it, which hangs from gantry to gantry and carries it by droppers */
export function addContactWire({ area, railway, parts, wire }: { area: Area; railway: Railway; parts: StreetParts; wire: RailwayWire }) {
  const contact = layPath({ area, points: wire.points, lift: railway.railTop + railway.contactHeight })
  const builder = parts.at({ material: 'cable', x: contact[0].x, z: contact[0].z })
  const carrier: Vector3[] = []
  for (let i = 1; i < contact.length; i++) for (let k = i === 1 ? 0 : 1; k <= pieces; k++) {
    const share = k / pieces
    const hang = 1 - (1 - least) * 4 * share * (1 - share)
    const low = contact[i - 1].clone().lerp(contact[i], share)
    const high = low.clone().add(new Vector3(0, railway.systemHeight * hang, 0))
    carrier.push(high)
    if (k % 2 === 1) builder.line({ path: [high, low], radius: 0.0025, colour: bronze })
  }
  builder.line({ path: carrier, radius: 0.007, colour: bronze })
  // main lines have two contact wires side by side
  for (const aside of wire.isMain ? [-0.03, 0.03] : [0]) builder.line({ path: contact.map((point) => point.clone().add(new Vector3(0, 0, aside))), radius: 0.0065, colour: copper })
}
