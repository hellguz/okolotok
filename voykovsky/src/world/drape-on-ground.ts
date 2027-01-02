import type { Area } from './area'
import type { DrawnGround } from './drawn-ground'

/** A corner of a flat piece: its place, then any values that change evenly over the piece */
export type Corner = number[]

/** Pieces with fewer square metres than this are left out */
const least = 1e-6
/** Metres beyond the edge of the area from which the drawn ground is level, see ground-height.ts */
const levelFrom = 330

/** Lays a triangle on the ground as it is drawn: cuts it along the grid lines and the diagonals between them, so that no crease rises through it. Beyond the mapped area the lines lie so far apart that groundHeight() alone would miss the drawn ground by metres. Adds the corners of triangles to out, all in one row, each as x, height, z and its other values; cells that lie further inside the area than inside are left out */
export function drapeOnGround({ area, ground, corners, inside, out }: { area: Area; ground: DrawnGround; corners: Corner[]; inside: number; out: number[] }) {
  if (corners.every(([x, z]) => Math.max(Math.abs(x) - area.halfX, Math.abs(z) - area.halfZ) >= levelFrom)) {
    for (const corner of corners) addCorner({ corner, height: area.terrain.mean, out })
    return
  }
  const { xs, zs } = ground.lines
  const [west, east] = [Math.min(...corners.map(([x]) => x)), Math.max(...corners.map(([x]) => x))]
  for (let c = findLine(xs, west); c < xs.length - 1 && xs[c] < east; c++) {
    const column = cut({ corners: cut({ corners, a: 1, b: 0, least: xs[c] }), a: -1, b: 0, least: -xs[c + 1] })
    if (column.length < 3) continue
    const [north, south] = [Math.min(...column.map(([, z]) => z)), Math.max(...column.map(([, z]) => z))]
    const isWithin = Math.max(-xs[c], xs[c + 1]) < area.halfX - inside
    for (let r = findLine(zs, north); r < zs.length - 1 && zs[r] < south; r++) {
      if (isWithin && Math.max(-zs[r], zs[r + 1]) < area.halfZ - inside) continue
      const cell = cut({ corners: cut({ corners: column, a: 0, b: 1, least: zs[r] }), a: 0, b: -1, least: -zs[r + 1] })
      if (cell.length >= 3) layCell({ ground, cell, c, r, out })
    }
  }
}

/** Both halves of a cell of the grid, which is split from its north-east to its south-west corner */
function layCell({ ground, cell, c, r, out }: { ground: DrawnGround; cell: Corner[]; c: number; r: number; out: number[] }) {
  const { xs, zs } = ground.lines
  const [west, east, north, south] = [xs[c], xs[c + 1], zs[r], zs[r + 1]]
  const [width, depth] = [east - west, south - north]
  const [northEast, southWest] = [ground.heightAt({ column: c + 1, row: r }), ground.heightAt({ column: c, row: r + 1 })]
  for (const side of [1, -1]) {
    const half = cut({ corners: cell, a: -side / width, b: -side / depth, least: -side * (west / width + north / depth + 1) })
    if (half.length < 3) continue
    const corner = side === 1 ? ground.heightAt({ column: c, row: r }) : ground.heightAt({ column: c + 1, row: r + 1 })
    const [alongX, alongZ] = side === 1 ? [northEast - corner, southWest - corner] : [corner - southWest, corner - northEast]
    const start = side === 1 ? corner : southWest + northEast - corner
    for (let i = 2; i < half.length; i++) {
      const piece = [half[0], half[i - 1], half[i]]
      if (findArea(piece) < least) continue
      for (const corner of piece) addCorner({ corner, height: start + (alongX * (corner[0] - west)) / width + (alongZ * (corner[1] - north)) / depth, out })
    }
  }
}

/** The part of a convex piece where a * x + b * z is at least so much. Plain loops, as this runs some ten thousand times at the start */
function cut({ corners, a, b, least: limit }: { corners: Corner[]; a: number; b: number; least: number }) {
  let isWhole = true
  for (const corner of corners) if (a * corner[0] + b * corner[1] < limit) isWhole = false
  if (isWhole) return corners
  const kept: Corner[] = []
  let last = corners[corners.length - 1]
  let lastOver = a * last[0] + b * last[1] - limit
  for (const corner of corners) {
    const over = a * corner[0] + b * corner[1] - limit
    if (over >= 0 !== lastOver >= 0) {
      const share = lastOver / (lastOver - over)
      const between: Corner = []
      for (let k = 0; k < corner.length; k++) between.push(last[k] + (corner[k] - last[k]) * share)
      kept.push(between)
    }
    if (over >= 0) kept.push(corner)
    last = corner
    lastOver = over
  }
  return kept
}

function addCorner({ corner, height, out }: { corner: Corner; height: number; out: number[] }) {
  out.push(corner[0], height, corner[1])
  for (let i = 2; i < corner.length; i++) out.push(corner[i])
}

function findArea([a, b, c]: Corner[]) {
  return Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2
}

/** Number of the last line before a place */
function findLine(lines: number[], place: number) {
  let [low, high] = [0, lines.length - 1]
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (lines[middle] <= place) low = middle
    else high = middle
  }
  return low
}
