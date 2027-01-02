import { MathUtils } from 'three/webgpu'
import { fieldGrid } from './field-grid'
import type { SnowField } from './snow-field'
import type { SnowPoint, SnowSheet } from './snow-sheet'

/** Squares beside a triangle that it still covers, so that none is missed between two */
const slack = 0.001
const { wide, rim, pace } = fieldGrid

/** A point of a sheet on the field: its column and row, metres above the ground, dirt, blend and bare */
type Corner = [column: number, row: number, up: number, dirt: number, blend: number, bare: number]

/** Lays a sheet over a field; what stands higher stays on top */
export function laySheet({ sheet: { rows, soil }, field }: { sheet: SnowSheet; field: SnowField }) {
  const corners = rows.map((row, r) => row.map((point) => toCorner({ point, dirt: soil[r], field })))
  if (!corners.some((row) => row.some(([column, line]) => column > 0 && line > 0 && column < wide - 1 && line < wide - 1))) return
  for (let r = 0; r < corners.length - 1; r++) for (let k = 0; k < corners[r].length - 1; k++) {
    layTriangle({ a: corners[r][k], b: corners[r][k + 1], c: corners[r + 1][k], field })
    layTriangle({ a: corners[r][k + 1], b: corners[r + 1][k + 1], c: corners[r + 1][k], field })
  }
}

function toCorner({ point: { x, y, z, outX, outZ, up, blend, bare = 0 }, dirt, field: { left, top, ground } }: { point: SnowPoint; dirt: number; field: SnowField }): Corner {
  const [column, row] = [(x + outX - left) / pace + rim, (z + outZ - top) / pace + rim]
  return [column, row, y + up - readGround({ ground, column, row }), dirt, blend, bare]
}

/** Height of the ground between the four values around a place */
function readGround({ ground, column, row }: { ground: Float32Array; column: number; row: number }) {
  const [x, y] = [MathUtils.clamp(column, 0, wide - 1.001), MathUtils.clamp(row, 0, wide - 1.001)]
  const [c, r] = [Math.floor(x), Math.floor(y)]
  const [u, v, at] = [x - c, y - r, r * wide + c]
  return (ground[at] * (1 - u) + ground[at + 1] * u) * (1 - v) + (ground[at + wide] * (1 - u) + ground[at + wide + 1] * u) * v
}

function layTriangle({ a, b, c, field: { up, dirt, blend, bare } }: { a: Corner; b: Corner; c: Corner; field: SnowField }) {
  const size = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  if (Math.abs(size) < 1e-6) return
  const [left, right] = [Math.max(Math.ceil(Math.min(a[0], b[0], c[0])), 0), Math.min(Math.floor(Math.max(a[0], b[0], c[0])), wide - 1)]
  const [top, bottom] = [Math.max(Math.ceil(Math.min(a[1], b[1], c[1])), 0), Math.min(Math.floor(Math.max(a[1], b[1], c[1])), wide - 1)]
  for (let row = top; row <= bottom; row++) for (let column = left; column <= right; column++) {
    const u = ((b[0] - column) * (c[1] - row) - (b[1] - row) * (c[0] - column)) / size
    const v = ((c[0] - column) * (a[1] - row) - (c[1] - row) * (a[0] - column)) / size
    const w = 1 - u - v
    if (u < -slack || v < -slack || w < -slack) continue
    const at = row * wide + column
    const height = a[2] * u + b[2] * v + c[2] * w
    if (height <= up[at]) continue
    up[at] = height
    dirt[at] = a[3] * u + b[3] * v + c[3] * w
    blend[at] = a[4] * u + b[4] * v + c[4] * w
    bare[at] = a[5] * u + b[5] * v + c[5] * w
  }
}
