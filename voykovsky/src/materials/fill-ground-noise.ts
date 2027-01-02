/** Cells after which the noise of the ground repeats when it is read from a picture */
export const noiseCells = 64
/** What mx_noise_float multiplies flat noise by */
const scale = 0.6616

/** Fills one layer of side times side numbers with the flat noise of mx_noise_float, -1 to 1 as 0 to 255, which repeats after noiseCells cells; other points than those of three.js, and the same look */
export function fillGroundNoise({ layer, side }: { layer: Uint8Array; side: number }) {
  const points = side / noiseCells
  const slopes = new Int8Array(noiseCells * noiseCells * 2)
  for (let cell = 0; cell < noiseCells * noiseCells; cell++) slopes.set(findSlope(scramble(cell)), cell * 2)
  const eased = Float32Array.from({ length: points }, (_, i) => ease((i + 0.5) / points))
  for (let cell = 0; cell < noiseCells * noiseCells; cell++) fillCell({ layer, side, points, slopes, eased, cell })
}

/** The points of one cell between its four corners; a million of them are filled at the start, so nothing is called in here */
function fillCell({ layer, side, points, slopes, eased, cell }: { layer: Uint8Array; side: number; points: number; slopes: Int8Array; eased: Float32Array; cell: number }) {
  const [left, top] = [cell % noiseCells, Math.floor(cell / noiseCells)]
  const [right, bottom] = [(left + 1) % noiseCells, (top + 1) % noiseCells]
  const [a, b, c, d] = [top * noiseCells + left, top * noiseCells + right, bottom * noiseCells + left, bottom * noiseCells + right].map((corner) => corner * 2)
  const [ax, ay, bx, by, cx, cy, dx, dy] = [slopes[a], slopes[a + 1], slopes[b], slopes[b + 1], slopes[c], slopes[c + 1], slopes[d], slopes[d + 1]]
  for (let j = 0; j < points; j++) {
    const y = (j + 0.5) / points
    const v = eased[j]
    const start = (top * points + j) * side + left * points
    for (let i = 0; i < points; i++) {
      const x = (i + 0.5) / points
      const u = eased[i]
      const above = ax * x + ay * y + (bx * (x - 1) + by * y - ax * x - ay * y) * u
      const below = cx * x + cy * (y - 1) + (dx * (x - 1) + dy * (y - 1) - cx * x - cy * (y - 1)) * u
      layer[start + i] = Math.round(((above + (below - above) * v) * scale * 0.5 + 0.5) * 255)
    }
  }
}

/** One of the eight directions of flat noise in three.js: one step along one axis and two along the other */
function findSlope(value: number) {
  const kind = value & 7
  const [first, second] = [kind & 1 ? -1 : 1, kind & 2 ? -2 : 2]
  return kind < 4 ? [first, second] : [second, first]
}

/** A whole number that looks random but is the same at every start */
function scramble(value: number) {
  const mixed = Math.imul(value ^ (value >>> 15), 0x2c1b3c6d) + 0x9e3779b9
  const again = Math.imul(mixed ^ (mixed >>> 12), 0x297a2d39)
  return (again ^ (again >>> 15)) >>> 0
}

function ease(t: number) {
  return t * t * t * (t * (t * 6 - 15) + 10)
}
