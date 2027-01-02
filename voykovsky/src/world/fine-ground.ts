import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu'
import type { Area, Point2, Rise } from './area'
import { groundHeight } from './ground-height'

const reach = 0.25
/** Offsets below this are left to the coarse terrain */
const least = 0.004

/** Dense surface for the squares of the terrain in which a fine height grid bends the ground */
export class FineGround {
  private readonly area: Area
  private readonly cellSize: number
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly indices: number[] = []

  constructor({ area, cellSize }: { area: Area; cellSize: number }) {
    this.area = area
    this.cellSize = cellSize
  }

  /** Builds the square with this first corner when a fine grid bends it; the terrain has to leave it out then */
  takeCell({ x, z }: { x: number; z: number }) {
    const rise = this.area.terrain.fine?.find((grid) => isBent({ grid, x, z, size: this.cellSize }))
    if (!rise) return false
    const count = Math.round(this.cellSize / rise.step)
    const first = this.positions.length / 3
    for (let r = 0; r <= count; r++) for (let c = 0; c <= count; c++) this.addPoint([x + c * rise.step, z + r * rise.step])
    const across = count + 1
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        const i = first + r * across + c
        this.indices.push(i, i + across, i + 1, i + 1, i + across, i + across + 1)
      }
    }
    return true
  }

  build() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(this.positions), 3))
    geometry.setAttribute('normal', new BufferAttribute(new Float32Array(this.normals), 3))
    geometry.setIndex(this.indices)
    return geometry
  }

  private addPoint([x, z]: Point2) {
    const { area } = this
    const at = (dx: number, dz: number) => groundHeight({ area, x: x + dx, z: z + dz })
    const normal = new Vector3(at(-reach, 0) - at(reach, 0), reach * 2, at(0, -reach) - at(0, reach)).normalize()
    this.positions.push(x, at(0, 0), z)
    this.normals.push(normal.x, normal.y, normal.z)
  }
}

function isBent({ grid, x, z, size }: { grid: Rise; x: number; z: number; size: number }) {
  const [column, row] = [Math.round((x - grid.x) / grid.step), Math.round((z - grid.z) / grid.step)]
  const count = Math.round(size / grid.step)
  if (column < 0 || row < 0 || column + count >= grid.columns || row + count >= grid.rows) return false
  for (let r = row; r <= row + count; r++) for (let c = column; c <= column + count; c++) if (Math.abs(grid.heights[r * grid.columns + c]) > least) return true
  return false
}
