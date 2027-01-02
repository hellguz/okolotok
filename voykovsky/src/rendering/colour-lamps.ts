import { InstancedMesh, type Object3D, type StorageBufferAttribute } from 'three/webgpu'
import type { Area } from '../world/area'
import { readLampColour } from './read-lamp-colour'

/** Gives the glass of every lamp the colour of the light it throws; lamps are those that were built, in their order */
export function colourLamps({ street, lamps, area, buffer }: { street: Object3D; lamps: Area['lamps']; area: Area; buffer: StorageBufferAttribute }) {
  const numbers = new Map(area.lamps.map((lamp, index) => [lamp, index]))
  for (const kind of new Set(lamps.map((lamp) => lamp[3]))) {
    const mesh = street.getObjectByName(`lamp ${kind}`)
    if (!(mesh instanceof InstancedMesh)) throw new Error(`The lamps of kind ${kind} are missing`)
    const colours = mesh.geometry.getAttribute('lampColour')
    lamps.filter((lamp) => lamp[3] === kind).forEach((lamp, i) => {
      const index = numbers.get(lamp)
      if (index === undefined) throw new Error('A built lamp is not in the list of all lamps')
      const { r, g, b } = readLampColour({ buffer, index }).colour
      colours.setXYZ(i, r, g, b)
    })
    colours.needsUpdate = true
  }
}
