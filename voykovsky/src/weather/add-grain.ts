import { createRandom } from '../geometry/create-random'

/** Gradient noise that repeats without a seam. Every layer lies at its own angle, so that several of them never look woven */
export function addGrain({ heights, size, count, weight, seed }: { heights: Float32Array; size: number; count: number; weight: number; seed: number }) {
  const random = createRandom(seed)
  const [a, b] = findTurn({ count, angle: 0.3 + random() * 0.9 })
  // the grid closes on itself after this many corners, which count up along it
  const corners = a * a + b * b
  const angles = Float32Array.from({ length: corners }, () => random() * Math.PI * 2)
  const [ways, downs] = [angles.map(Math.cos), angles.map(Math.sin)]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [u, v] = [(a * x - b * y) / size, (b * x + a * y) / size]
      const [column, row] = [Math.floor(u), Math.floor(v)]
      const [e, f] = [u - column, v - row]
      const corner = (((a * column + b * row) % corners) + corners) % corners
      const [right, below, last] = [(corner + a) % corners, (corner + b) % corners, (corner + a + b) % corners]
      const [s, t] = [ease(e), ease(f)]
      const p = ways[corner] * e + downs[corner] * f
      const q = ways[right] * (e - 1) + downs[right] * f
      const r = ways[below] * e + downs[below] * (f - 1)
      const o = ways[last] * (e - 1) + downs[last] * (f - 1)
      const top = p + (q - p) * s
      heights[y * size + x] += (top + (r + (o - r) * s - top) * t) * weight * 1.4
    }
  }
}

/** Whole steps along both edges of the tile for a grid turned by about this angle; without a common divisor, so that its corners can be counted */
function findTurn({ count, angle }: { count: number; angle: number }) {
  const b = Math.max(Math.round(count * Math.sin(angle)), 1)
  let a = Math.max(Math.round(count * Math.cos(angle)), 1)
  while (divide(a, b) > 1) a++
  return [a, b]
}

function divide(a: number, b: number): number {
  return b ? divide(b, a % b) : a
}

function ease(t: number) {
  return t * t * t * (t * (t * 6 - 15) + 10)
}
