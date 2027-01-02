import { fieldGrid } from './field-grid'
import type { Steps } from './steps'

const { across, rim, wide } = fieldGrid
const triangles = across * across * 2 - 2
const parents = triangles - across * across
/** Longest sides of a triangle that are always cut and never cut, in squares */
const longest = 12
/** Triangles measured in one step, and ones that are cut or kept */
const [measuredPerStep, cutPerStep] = [2048, 256]
/** The two ends of the long side of every triangle and its corner across, as places in the field */
let sides: Uint32Array | undefined

/** Metres and other differences between a surface and the middle of a side that is laid over it, above 1 where that shows */
export type Misfit = (a: number, b: number, middle: number) => number

/** Covers a field with triangles, small only where the surface bends. Fields side by side get the same corners along their common edge, so nothing shows between them. Calls found for the three corners of each, counter-clockwise from above */
export function* cutField({ misfit, found }: { misfit: Misfit; found: (a: number, b: number, c: number) => void }): Steps<void> {
  sides ??= listSides()
  const errors = yield* measureErrors({ sides, misfit })
  const start = rim * wide + rim
  const [topLeft, topRight, bottomLeft, bottomRight] = [start, start + across, start + across * wide, start + across * (wide + 1)]
  // three corners each, the next triangle last
  const open = [bottomRight, topLeft, bottomLeft, topLeft, bottomRight, topRight]
  for (let n = 1; open.length > 0; n++) {
    cutNext({ open, errors, found })
    if (n % cutPerStep === 0) yield
  }
}

/** What every middle of a side needs: at least as much as the smaller ones below it, and along the edge of the field only what the edge itself needs */
function* measureErrors({ sides, misfit }: { sides: Uint32Array; misfit: Misfit }): Steps<Float32Array> {
  const errors = new Float32Array(wide * wide)
  // each size has twice as many triangles as the one before it, the biggest come first
  const firstShort = 2 ** (1 + Math.ceil(Math.log2((across * Math.SQRT2) / longest) * 2)) - 2
  for (let i = triangles - 1; i >= 0; i--) {
    if (i % measuredPerStep === 0) yield
    const [a, b, c] = [sides[i * 3], sides[i * 3 + 1], sides[i * 3 + 2]]
    const middle = (a + b) / 2
    const own = Math.max(errors[middle], i < firstShort ? 1000 : misfit(a, b, middle))
    if (i >= parents) errors[middle] = own
    else if (isEdge(middle)) errors[middle] = Math.max(own, errors[(a + middle) / 2], errors[(b + middle) / 2])
    else errors[middle] = Math.max(own, errors[(a + c) / 2], errors[(b + c) / 2])
  }
  // nothing below a side that stays whole may be cut
  for (let i = 0; i < parents; i++) {
    if (i % (measuredPerStep * 4) === 0) yield
    const [a, b, c] = [sides[i * 3], sides[i * 3 + 1], sides[i * 3 + 2]]
    const most = errors[(a + b) / 2]
    const [left, right] = [(a + c) / 2, (b + c) / 2]
    errors[left] = Math.min(errors[left], most)
    errors[right] = Math.min(errors[right], most)
  }
  return errors
}

/** Keeps the last triangle of a list, or puts its two halves in its place */
function cutNext({ open, errors, found }: { open: number[]; errors: Float32Array; found: (a: number, b: number, c: number) => void }) {
  const at = open.length - 3
  const [a, b, c] = [open[at], open[at + 1], open[at + 2]]
  const middle = (a + b) / 2
  open.length = at
  if (findLength(a, c) < 1 || findLength(a, b) < 1.5 || errors[middle] <= 1) return found(a, b, c)
  open.push(b, c, middle, c, a, middle)
}

function findLength(a: number, b: number) {
  return Math.hypot((a % wide) - (b % wide), Math.floor(a / wide) - Math.floor(b / wide))
}

function isEdge(place: number) {
  const [column, row] = [(place % wide) - rim, Math.floor(place / wide) - rim]
  return column === 0 || row === 0 || column === across || row === across
}

/** Big triangles first; the two halves of number i are 2i + 2 and 2i + 3 */
function listSides() {
  const list = new Uint32Array(triangles * 3)
  const start = rim * wide + rim
  const [topLeft, topRight, bottomLeft, bottomRight] = [start, start + across, start + across * wide, start + across * (wide + 1)]
  list.set([topLeft, bottomRight, topRight, bottomRight, topLeft, bottomLeft])
  for (let i = 0; i < parents; i++) {
    const [a, b, c] = [list[i * 3], list[i * 3 + 1], list[i * 3 + 2]]
    const middle = (a + b) / 2
    list.set([c, a, middle, b, c, middle], (i * 2 + 2) * 3)
  }
  return list
}
