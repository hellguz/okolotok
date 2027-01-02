import { areaSize } from '../place/area-size'

/** Metres per cell of public/data/walk-field.png, whose cells reach over the whole area */
const cell = 0.5
const { halfX, halfZ } = areaSize
const [columns, rows] = [(halfX * 2) / cell, (halfZ * 2) / cell]
/** Metres that one step of a byte stands for */
const roomStep = 0.02
/** Metres of water that the bytes 0 and 255 of the puddles stand for, and by how much the water of full puddles lies higher than that of the smallest (weather/water-size.ts and find-water.ts) */
const puddleFrom = -0.06
const puddleTo = 0.09
const puddleRise = 0.024
/** People walk around water deeper than this */
const shallow = 0.004

/** How much room there is around every place: metres to the nearest wall, post, trunk, parked car or street */
export class WalkField {
  /** Both levels, one after the other */
  private rooms: Uint8Array
  private puddles: Uint8Array
  /** Bytes from here on are wet now; above 255 nothing is */
  private wetFrom = 256

  /** pixels is the picture with stride bytes per pixel, 3 or 4 */
  constructor({ pixels, stride }: { pixels: ArrayLike<number>; stride: number }) {
    const cells = columns * rows
    if (pixels.length !== cells * stride) throw new Error('walk-field.png has another size than walk-field.ts')
    this.rooms = new Uint8Array(cells * 2)
    this.puddles = new Uint8Array(cells)
    for (let i = 0; i < cells; i++) {
      this.rooms[i] = pixels[i * stride]
      this.rooms[i + cells] = pixels[i * stride + 1]
      this.puddles[i] = pixels[i * stride + 2]
    }
  }

  /** puddles and flood as in the weather state */
  setWater({ puddles, flood }: { puddles: number; flood: number }) {
    if (puddles < 0.1 && flood < shallow) {
      this.wetFrom = 256
      return
    }
    const depth = shallow + (1 - puddles) * puddleRise - flood
    this.wetFrom = Math.max(((depth - puddleFrom) / (puddleTo - puddleFrom)) * 255, 1)
  }

  /** Metres of free room around a place, never more than there really is by over 0.04 m; level 1 is on bridges and stairs */
  room(level: number, x: number, z: number) {
    const u = (x + halfX) / cell - 0.5
    const v = (z + halfZ) / cell - 0.5
    if (u < 0 || v < 0 || u >= columns - 1 || v >= rows - 1) return 0
    const column = Math.floor(u)
    const row = Math.floor(v)
    const right = u - column
    const down = v - row
    const i = level * columns * rows + row * columns + column
    const above = this.rooms[i] * (1 - right) + this.rooms[i + 1] * right
    const below = this.rooms[i + columns] * (1 - right) + this.rooms[i + columns + 1] * right
    return (above * (1 - down) + below * down) * roomStep
  }

  isWet(x: number, z: number) {
    if (this.wetFrom > 255) return false
    const column = Math.floor((x + halfX) / cell)
    const row = Math.floor((z + halfZ) / cell)
    if (column < 0 || row < 0 || column >= columns || row >= rows) return false
    return this.puddles[row * columns + column] >= this.wetFrom
  }
}
