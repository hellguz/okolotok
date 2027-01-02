import { fieldGrid } from './field-grid'
import type { Steps } from './steps'

/** Weights of a value and of the first and second ones beside it */
const wide = [0.375, 0.25, 0.0625]
const narrow = [0.5, 0.25, 0]
const { wide: count } = fieldGrid
/** Shared by all, so only one field may be worked on at a time */
const swap = new Float32Array(count * count)

/** Evens out the values of a field over about a square and a half per pass, or over less */
export function* blurField({ values, passes, isNarrow = false }: { values: Float32Array; passes: number; isNarrow?: boolean }): Steps<void> {
  // a field that is the same everywhere stays so
  if (values.every((value) => value === values[0])) return
  for (let pass = 0; pass < passes; pass++) {
    blurLines({ from: values, to: swap, step: 1, next: count, weights: isNarrow ? narrow : wide })
    yield
    blurLines({ from: swap, to: values, step: count, next: 1, weights: isNarrow ? narrow : wide })
    yield
  }
}

function blurLines({ from, to, step, next, weights: [own, first, second] }: { from: Float32Array; to: Float32Array; step: number; next: number; weights: number[] }) {
  const last = count - 1
  for (let line = 0; line < count; line++) {
    const start = line * next
    let [a, b, c, d] = [from[start], from[start], from[start], from[start + step]]
    for (let i = 0; i < count; i++) {
      const e = from[start + Math.min(i + 2, last) * step]
      to[start + i * step] = c * own + (b + d) * first + (a + e) * second
      a = b
      b = c
      c = d
      d = e
    }
  }
}
