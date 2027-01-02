import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu'
import { vehicleAtlasSize, vehicleSwatches, vehicleTiles, type VehicleSwatch, type VehicleTile } from './vehicle-atlas'

export interface Corner { position: Vector3; normal: Vector3; uv: [number, number] }

/** Collects the triangles of a vehicle and mirrors them to its other side */
export class VehicleMesh {
  private positions: number[] = []
  private normals: number[] = []
  private uvs: number[] = []
  private indices: number[] = []
  /** Newest corner with each hash, and for every corner the one before it with the same hash, or -1 */
  private known = new Map<number, number>()
  private earlier: number[] = []
  /** Eight rounded numbers per corner, equal for corners that become one */
  private rounded: number[] = []

  triangle(a: Corner, b: Corner, c: Corner) {
    this.single(a, b, c)
    this.indices.push(this.add(a, -1), this.add(c, -1), this.add(b, -1))
  }

  /** Triangle that must not be mirrored */
  single(a: Corner, b: Corner, c: Corner) {
    this.indices.push(this.add(a, 1), this.add(b, 1), this.add(c, 1))
  }

  /** Flat plate given anticlockwise as seen from outside */
  plate(points: Vector3[], swatch: VehicleSwatch) {
    const normal = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize()
    const corners = points.map((position) => swatchCorner({ position, normal, swatch }))
    for (let i = 2; i < corners.length; i++) this.triangle(corners[0], corners[i - 1], corners[i])
  }

  /** The finished mesh; lift moves its points up or down by their x and height */
  build(lift?: (x: number, y: number) => number) {
    if (lift) this.raise(lift)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    geometry.setAttribute('uv', new BufferAttribute(new Float32Array(this.uvs), 2))
    geometry.setIndex(new BufferAttribute(new Uint32Array(this.indices), 1))
    return geometry
  }

  private raise(lift: (x: number, y: number) => number) {
    const step = 0.002
    for (let i = 0; i < this.positions.length; i += 3) {
      const [x, y] = [this.positions[i], this.positions[i + 1]]
      this.positions[i + 1] = y + lift(x, y)
      // normals turn with the slope of the lift
      const [along, up] = [lift(x + step, y) - lift(x - step, y), lift(x, y + step) - lift(x, y - step)].map((change) => change / (2 * step))
      const ny = this.normals[i + 1] / (1 + up)
      const nx = this.normals[i] - ny * along
      const size = Math.hypot(nx, ny, this.normals[i + 2])
      this.normals[i] = nx / size
      this.normals[i + 1] = ny / size
      this.normals[i + 2] /= size
    }
  }

  private add({ position: p, normal: n, uv }: Corner, side: number) {
    const values = [p.x, p.y, p.z * side, n.x, n.y, n.z * side, uv[0], uv[1]]
    const { rounded, earlier, known } = this
    const index = this.positions.length / 3
    let hash = 0
    // the numbers of the new corner stand behind those of the known ones, and stay if it is new
    for (let i = 0; i < 8; i++) {
      const value = Math.round(values[i] * 5000)
      rounded[index * 8 + i] = value
      hash = (Math.imul(hash, 31) + value) | 0
    }
    const newest = known.get(hash) ?? -1
    for (let other = newest; other >= 0; other = earlier[other]) if (this.isSame(other, index)) return other
    earlier[index] = newest
    known.set(hash, index)
    this.positions.push(values[0], values[1], values[2])
    this.normals.push(values[3], values[4], values[5])
    this.uvs.push(values[6], values[7])
    return index
  }

  private isSame(a: number, b: number) {
    for (let i = 0; i < 8; i++) if (this.rounded[a * 8 + i] !== this.rounded[b * 8 + i]) return false
    return true
  }
}

/** Corner in one plain colour */
export function swatchCorner({ position, normal, swatch }: { position: Vector3; normal: Vector3; swatch: VehicleSwatch }): Corner {
  const cell = vehicleSwatches.find(({ name }) => name === swatch)
  if (!cell) throw new Error(`The vehicle atlas has no ${swatch} swatch`)
  return { position, normal, uv: [(cell.left + cell.size / 2) / vehicleAtlasSize.width, (cell.top + cell.size / 2) / vehicleAtlasSize.height] }
}

/** Texture coordinate of a point given in metres inside a tile */
export function vehicleTileUv(tile: VehicleTile, across: number, up: number): [number, number] {
  const { left, bottom, scale, originX, originY } = vehicleTiles[tile]
  return [(left + (across - originX) * scale) / vehicleAtlasSize.width, (bottom - (up - originY) * scale) / vehicleAtlasSize.height]
}
