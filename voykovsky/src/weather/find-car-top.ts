import type { BufferGeometry } from 'three/webgpu'

/** Metres between the places at which the height of a car is noted */
const step = 0.05

export interface CarTop { front: number; rear: number; heightAt: (x: number, z: number) => number }

/** Height of the outside of a car seen from above, in its own metres; 0 beside it */
export function findCarTop(geometry: BufferGeometry): CarTop {
  const { index, attributes: { position } } = geometry
  geometry.computeBoundingBox()
  const { boundingBox } = geometry
  if (!index || !boundingBox) throw new Error('A car without triangles')
  const { min, max } = boundingBox
  const [columns, rows] = [Math.ceil((max.x - min.x) / step) + 1, Math.ceil((max.z - min.z) / step) + 1]
  const heights = new Float32Array(columns * rows)
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k)).map((v) => [(position.getX(v) - min.x) / step, (position.getZ(v) - min.z) / step, position.getY(v)])
    note({ heights, columns, rows, a, b, c })
  }
  return { front: max.x, rear: min.x, heightAt: (x, z) => readHeight({ heights, columns, rows, x: (x - min.x) / step, z: (z - min.z) / step }) }
}

/** Keeps the highest triangle at every place */
function note({ heights, columns, rows, a, b, c }: { heights: Float32Array; columns: number; rows: number; a: number[]; b: number[]; c: number[] }) {
  const area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
  if (Math.abs(area) < 1e-6) return
  const [left, right] = [Math.max(Math.ceil(Math.min(a[0], b[0], c[0])), 0), Math.min(Math.floor(Math.max(a[0], b[0], c[0])), columns - 1)]
  const [top, bottom] = [Math.max(Math.ceil(Math.min(a[1], b[1], c[1])), 0), Math.min(Math.floor(Math.max(a[1], b[1], c[1])), rows - 1)]
  for (let row = top; row <= bottom; row++) for (let column = left; column <= right; column++) {
    const u = ((b[0] - column) * (c[1] - row) - (b[1] - row) * (c[0] - column)) / area
    const v = ((c[0] - column) * (a[1] - row) - (c[1] - row) * (a[0] - column)) / area
    if (u < -0.001 || v < -0.001 || u + v > 1.001) continue
    const at = row * columns + column
    heights[at] = Math.max(heights[at], a[2] * u + b[2] * v + c[2] * (1 - u - v))
  }
}

/** Between the four values around a place; the ones beside the car count for nothing unless the nearest is one of them */
function readHeight({ heights, columns, rows, x, z }: { heights: Float32Array; columns: number; rows: number; x: number; z: number }) {
  if (heights[clamp(Math.round(z), rows) * columns + clamp(Math.round(x), columns)] === 0) return 0
  const [column, row] = [Math.floor(x), Math.floor(z)]
  let [sum, weights] = [0, 0]
  for (let r = row; r <= row + 1; r++) for (let c = column; c <= column + 1; c++) {
    const height = heights[clamp(r, rows) * columns + clamp(c, columns)]
    const weight = height === 0 ? 0 : (1 - Math.abs(x - c)) * (1 - Math.abs(z - r))
    sum += height * weight
    weights += weight
  }
  return weights === 0 ? 0 : sum / weights
}

function clamp(value: number, count: number) {
  return Math.min(Math.max(value, 0), count - 1)
}
