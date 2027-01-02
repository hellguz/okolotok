import type { Node } from 'three/webgpu'
import { float, smoothstep, step, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { isOpen } from '../weather/is-open'
import { readShelter } from '../weather/read-shelter'
import { shelterBase } from '../weather/shelter-size'

export const rimeColour = vec3(0.76, 0.8, 0.86)

/** Where a wall is looked for around a place, and the metres by which it has to rise above it */
const around: [number, number][] = [[1.5, 0.5], [-0.5, 1.5], [-1.5, -0.5], [0.5, -1.5]]
const wallHeight = 2.5
/** Share of the frost that warm walls take away */
const thawed = 0.9

/** Share of frost at a place: none under roofs, little beside warm houses. Stray from 0 to 1 breaks up the edge. Reads five pictures, so call it only while there is frost */
export function findRime({ environment, place, stray }: { environment: Environment; place: Node<'vec3'>; stray: Node<'float'> }) {
  const { frost } = environment.uniforms
  const reach = stray.mul(0.8).add(0.6).toVar()
  const walls = around.map(([x, z]) => step(wallHeight, readShelter({ environment, place: place.add(vec3(x, 0, z).mul(reach)) }).r.sub(shelterBase).sub(place.y)))
  const warm = smoothstep(0, 0.5, walls.reduce<Node<'float'>>((sum, one) => sum.add(one.mul(0.25)), float(0)))
  // a little frost already whitens the tips
  return frost.mul(frost.oneMinus().add(1)).mul(isOpen({ environment, place })).mul(warm.mul(thawed).oneMinus())
}
