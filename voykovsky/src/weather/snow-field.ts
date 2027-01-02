import { fieldGrid } from './field-grid'

/** All snow on the ground of a cell as one surface seen from above, row by row: metres of the ground, of the snow above it (below 0 it hides), how dirty it is, how much it looks like the snow around heaps and how far the ground shows, 0-1 */
export interface SnowField { left: number; top: number; ground: Float32Array; up: Float32Array; dirt: Float32Array; blend: Float32Array; bare: Float32Array }

/** An empty field for the cell that begins at a place */
export function createSnowField({ left, top }: { left: number; top: number }): SnowField {
  const count = fieldGrid.wide ** 2
  return { left, top, ground: new Float32Array(count), up: new Float32Array(count), dirt: new Float32Array(count), blend: new Float32Array(count).fill(1), bare: new Float32Array(count) }
}
