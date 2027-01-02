import { fieldGrid } from './field-grid'
import type { Steps } from './steps'

/** Squares of the field between two values that were measured, and how many of those lie before the first one of the field */
export const splineGrid = { every: 4, before: 1, count: (fieldGrid.wide - 1) / 4 + 3 }
const { every, count } = splineGrid
const { wide } = fieldGrid
/** Shares of the four values around each place between two of them */
const shares = Array.from({ length: every }, (_, i) => findShares(i / every))
/** Lines worked out in one step */
const linesPerStep = 16
/** Shared by all, so only one surface may be worked on at a time */
const swap = new Float32Array(wide * count)

/** Lays the smoothest surface through values measured far apart, without a crease at any of them */
export function* spreadSpline({ from, to }: { from: Float32Array; to: Float32Array }): Steps<void> {
  for (let row = 0; row < count; row++) {
    for (let i = 0; i < wide; i++) swap[row * wide + i] = mix({ values: from, start: row * count, step: 1, i })
    if (row % linesPerStep === 0) yield
  }
  for (let column = 0; column < wide; column++) {
    for (let i = 0; i < wide; i++) to[i * wide + column] = mix({ values: swap, start: column, step: wide, i })
    if (column % linesPerStep === 0) yield
  }
}

function mix({ values, start, step, i }: { values: Float32Array; start: number; step: number; i: number }) {
  // the last place lies on a value, whose neighbour behind counts for nothing
  const [first, share] = [Math.floor(i / every), shares[i % every]]
  let sum = 0
  for (let k = 0; k < 4; k++) sum += share[k] === 0 ? 0 : values[start + (first + k) * step] * share[k]
  return sum
}

function findShares(t: number) {
  return [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t ** 2 + 4) / 6, (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) / 6, t ** 3 / 6]
}
