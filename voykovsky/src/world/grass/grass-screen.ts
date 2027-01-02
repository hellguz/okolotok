import { DataTexture, NearestFilter, RedFormat, RepeatWrapping, UnsignedByteType, Vector2, type Node } from 'three/webgpu'
import { float, texture } from 'three/tsl'
import type { Sight } from '../../culling/sight'
import type { Area } from '../area'
import { groundHeight } from '../ground-height'

/** Blocks along one side, their size in metres, and the most that grass and slope rise above the middle of one */
const [blocks, size, rise] = [20, 6, 1.6]

/** Which blocks of lawn around the walker stand behind houses, as a small picture that repeats over the map */
export class GrassScreen {
  private readonly area: Area
  private readonly data = new Uint8Array(blocks * blocks)
  private readonly map = new DataTexture(this.data, blocks, blocks, RedFormat, UnsignedByteType)
  private readonly at = new Vector2(Infinity, Infinity)
  private readonly box = { west: 0, east: 0, bottom: 0, top: 0, north: 0, south: 0 }
  private version = -1

  constructor({ area }: { area: Area }) {
    this.area = area
    this.map.wrapS = RepeatWrapping
    this.map.wrapT = RepeatWrapping
    this.map.minFilter = NearestFilter
    this.map.magFilter = NearestFilter
    this.map.needsUpdate = true
  }

  /** Looks again when the walker has moved */
  update({ x, z, sight }: { x: number; z: number; sight: Sight }) {
    const [column, row] = [Math.floor(x / size), Math.floor(z / size)]
    if (sight.version === this.version && this.at.x === column && this.at.y === row) return
    this.version = sight.version
    this.at.set(column, row)
    for (let r = row - blocks / 2; r < row + blocks / 2; r++) {
      for (let c = column - blocks / 2; c < column + blocks / 2; c++) this.data[wrap(r) * blocks + wrap(c)] = this.hides({ column: c, row: r, sight }) ? 255 : 0
    }
    this.map.needsUpdate = true
  }

  /** True where a house stands in the way */
  covers(at: Node<'vec2'>) {
    return texture(this.map, at.div(size * blocks)).level(float(0)).r.greaterThan(0.5)
  }

  private hides({ column, row, sight }: { column: number; row: number; sight: Sight }) {
    const { box } = this
    box.west = column * size
    box.east = box.west + size
    box.north = row * size
    box.south = box.north + size
    box.bottom = groundHeight({ area: this.area, x: box.west + size / 2, z: box.north + size / 2 })
    box.top = box.bottom + rise
    return sight.hidesCell(box)
  }
}

function wrap(i: number) {
  return ((i % blocks) + blocks) % blocks
}
