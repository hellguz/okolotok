import { Color, Vector3 } from 'three/webgpu'
import type { Area } from '../area'
import { groundHeight } from '../ground-height'
import type { StreetParts } from './street-parts'

const dark = new Color('#4f5355')
const pieces = 8
/** Part of its length that a wire hangs down in the middle */
const sag = 0.015

/** Wires that hang between poles and houses */
export function addCables({ area, parts }: { area: Area; parts: StreetParts }) {
  for (const [x, z, height, endX, endZ, endHeight] of area.street.cables) {
    const from = new Vector3(x, groundHeight({ area, x, z }) + height, z)
    const to = new Vector3(endX, groundHeight({ area, x: endX, z: endZ }) + endHeight, endZ)
    const drop = from.distanceTo(to) * sag * 4
    const path = Array.from({ length: pieces + 1 }, (_, i) => from.clone().lerp(to, i / pieces).add(new Vector3(0, -drop * (i / pieces) * (1 - i / pieces), 0)))
    parts.at({ material: 'cable', x, z }).line({ path, radius: 0.012, colour: dark })
  }
}
