import { Vector3 } from 'three/webgpu'
import type { TreeSpecies } from './tree-species'
import type { TreeBuffers } from './create-tree-buffers'

/** Snow on one bough: where it lies, the way the bough grows and its size, metres */
export interface Cushion { position: Vector3; direction: Vector3; random: number; light: number }

/** Rings of a cushion from the trunk outwards: place along it, share of its width and of its height, and how far it hangs over the tip of the bough */
const fullRings = [0, 0.09, 0.27, 0.5, 0.74, 0.92, 1].map(roundRing)
const fewRings = [{ along: 0, wide: 0.6, high: 0.35, hang: 0 }, { along: 0.6, wide: 1, high: 1, hang: 0 }, { along: 1, wide: 0.66, high: 0.35, hang: 0.12 }]
/** Corners across a cushion: place from side to side, share of the height and how much the surface faces up */
const fullColumns = [{ aside: -1, high: -0.25, up: 0.15 }, { aside: -0.84, high: 0.38, up: 0.45 }, { aside: -0.46, high: 0.86, up: 0.85 }, { aside: 0, high: 1, up: 1 }, { aside: 0.46, high: 0.86, up: 0.85 }, { aside: 0.84, high: 0.38, up: 0.45 }, { aside: 1, high: -0.25, up: 0.15 }]
const fewColumns = [{ aside: -1, high: -0.25, up: 0.4 }, { aside: 0, high: 1, up: 1 }, { aside: 1, high: -0.25, up: 0.4 }]
/** Marks the corners of cushions in the colour attribute, where leaves have 0 and wood has 1 */
const mark = 0.3
/** Height in metres that the colour attribute can hold */
export const highestCushion = 0.5
/** Size of a cushion against that of a leaf cluster */
const size = { long: 1.9, wide: 0.62, high: 0.62 }

/** Rounded loads of snow on the boughs of a conifer; the few of a far level are larger, and so is the leaf texture on their fringe */
export function addCushions({ buffers, cushions, species, grow, isSimple }: { buffers: TreeBuffers; cushions: Cushion[]; species: TreeSpecies; grow: number; isSimple: boolean }) {
  const { positions, normals, uvs, colours, indices } = buffers
  const rings = isSimple ? fewRings : fullRings
  const columns = isSimple ? fewColumns : fullColumns
  const unit = species.leafSize * grow
  const point = new Vector3()
  const normal = new Vector3()
  for (const { position, direction, random, light } of cushions) {
    const side = new Vector3(-direction.z, 0, direction.x).normalize()
    const swell = 0.7 + ((random * 7.31) % 1) * 0.6
    const [long, wide, high] = [unit * size.long * swell, unit * size.wide * (0.8 + ((random * 3.77) % 1) * 0.4), Math.min(unit * size.high * swell, highestCushion)]
    const hue = Math.sin(random * 1543) * 0.5 + 0.5
    const start = positions.length / 3
    rings.forEach((ring) => {
      const bend = Math.sin(random * 91 + ring.along * 5) * 0.22 * wide
      columns.forEach((column) => {
        const lump = 1 + Math.sin(random * 377 + ring.along * 6 + column.aside * 3.4) * 0.12
        const rise = (ring.high * column.high * lump - ring.hang) * high
        point.copy(position).addScaledVector(direction, (ring.along - 0.4) * long).addScaledVector(side, column.aside * ring.wide * wide * lump + bend)
        // the load bends the tip of its bough down
        point.y += rise + high * 0.15 - ring.along * ring.along * long * 0.09
        normal.set(0, column.up, 0).addScaledVector(side, column.aside * 0.7).addScaledVector(direction, (ring.along - 0.45) * 1.1).normalize()
        positions.push(point.x, point.y, point.z)
        normals.push(normal.x, normal.y, normal.z)
        uvs.push(0.5 + column.aside * 0.5, ring.along)
        colours.push(light, hue, Math.min(Math.max(rise, 0) / highestCushion, 1), mark)
      })
    })
    for (let r = 0; r < rings.length - 1; r++) {
      for (let c = 0; c < columns.length - 1; c++) {
        const a = start + r * columns.length + c
        const b = a + columns.length
        indices.push(a, a + 1, b + 1, a, b + 1, b)
      }
    }
  }
}

/** A ring of a load that is round at both ends */
function roundRing(along: number) {
  const round = Math.sqrt(1 - (along * 2 - 1) ** 2)
  return { along, wide: 0.28 + round * 0.74, high: 0.18 + round * 0.84, hang: along > 0.9 ? 0.12 : 0 }
}
