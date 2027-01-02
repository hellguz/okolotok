import { fieldGrid } from './field-grid'
import type { SnowField } from './snow-field'

const { rim, wide, pace } = fieldGrid
/** Every second place of the field is kept, which is less than a shoe is wide */
const thinned = 2
const across = Math.ceil(wide / thinned)

/** Heights of the drawn snow of one cell, for whoever stands on it */
export class SnowHeights {
  private left: number
  private top: number
  private heights = new Float32Array(across * across)

  constructor({ left, top, up }: SnowField) {
    this.left = left
    this.top = top
    for (let row = 0; row < across; row++) for (let column = 0; column < across; column++) this.heights[row * across + column] = Math.max(up[row * thinned * wide + column * thinned], 0)
  }

  /** Metres of snow above the ground at a place in the cell */
  heightAt(x: number, z: number) {
    const column = Math.min(Math.max(((x - this.left) / pace + rim) / thinned, 0), across - 1.001)
    const row = Math.min(Math.max(((z - this.top) / pace + rim) / thinned, 0), across - 1.001)
    const [c, r] = [Math.floor(column), Math.floor(row)]
    const [u, v, i] = [column - c, row - r, r * across + c]
    const { heights } = this
    return (heights[i] * (1 - u) + heights[i + 1] * u) * (1 - v) + (heights[i + across] * (1 - u) + heights[i + across + 1] * u) * v
  }
}
