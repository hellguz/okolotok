import { MathUtils } from 'three/webgpu'
import { fieldGrid } from './field-grid'
import type { SnowField } from './snow-field'

const { rim, wide, pace } = fieldGrid

/** Value of a field between the four squares around a place */
export function readField({ field: { left, top }, values, x, z }: { field: SnowField; values: Float32Array; x: number; z: number }) {
  const column = MathUtils.clamp((x - left) / pace + rim, 0, wide - 1.001)
  const row = MathUtils.clamp((z - top) / pace + rim, 0, wide - 1.001)
  const [c, r] = [Math.floor(column), Math.floor(row)]
  const [u, v, at] = [column - c, row - r, r * wide + c]
  return (values[at] * (1 - u) + values[at + 1] * u) * (1 - v) + (values[at + wide] * (1 - u) + values[at + wide + 1] * u) * v
}
