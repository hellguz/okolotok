import { BufferAttribute, BufferGeometry } from 'three/webgpu'
import { createRandom } from '../../geometry/create-random'

/**
 * Blades for one square of lawn. root holds x and z in shares of the square and the rank of the blade: where the lawn is thin, high ranks are missing.
 * position is the bent middle line for a height of 1, blade holds the direction of its width, its shade and how far up the vertex is
 */
export function createBlades({ count, bends, seed }: { count: number; bends: number; seed: number }) {
  const random = createRandom(seed)
  const vertices = (bends + 1) * 2 + 1
  const [position, root, blade] = [3, 3, 4].map((size) => new BufferAttribute(new Float32Array(count * vertices * size), size))
  const indices: number[] = []
  // rows and columns with scatter cover the square better than chance does
  const columns = Math.ceil(Math.sqrt(count))
  const ranks = mixNumbers({ count, random })
  for (let i = 0; i < count; i++) {
    const [x, z] = [((i % columns) + random()) / columns - 0.5, ((Math.floor(i / columns) + random()) * columns) / count - 0.5]
    const angle = random() * Math.PI * 2
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)]
    const shade = random()
    // some stand, most bend over, a few lie
    const lean = 0.2 + random() ** 1.6 * 1.1
    const start = i * vertices
    for (let v = 0; v < vertices; v++) {
      const isTip = v === vertices - 1
      const t = isTip ? 1 : Math.floor(v / 2) / (bends + 1)
      const side = isTip ? 0 : (v % 2 ? 1 : -1) * (1 - t * t * 0.55)
      const away = t * t * lean
      position.setXYZ(start + v, -dz * away, t * (1 - 0.22 * t * Math.min(lean, 1)), dx * away)
      root.setXYZ(start + v, x, Math.min(z, 0.5), ranks[i])
      blade.setXYZW(start + v, dx * side, dz * side, shade, t)
    }
    for (let bend = 0; bend < bends; bend++) {
      const at = start + bend * 2
      indices.push(at, at + 1, at + 3, at, at + 3, at + 2)
    }
    indices.push(start + bends * 2, start + bends * 2 + 1, start + bends * 2 + 2)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', position)
  geometry.setAttribute('root', root)
  geometry.setAttribute('blade', blade)
  geometry.setIndex(indices)
  return geometry
}

/** The numbers from 0 to 1 in even steps, in any order */
function mixNumbers({ count, random }: { count: number; random: () => number }) {
  const ranks = Array.from({ length: count }, (_, i) => (i + 0.5) / count)
  for (let i = count - 1; i > 0; i--) {
    const other = Math.floor(random() * (i + 1))
    const rank = ranks[i]
    ranks[i] = ranks[other]
    ranks[other] = rank
  }
  return ranks
}
