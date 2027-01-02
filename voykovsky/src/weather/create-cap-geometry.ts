import { BufferAttribute, BufferGeometry, Vector3 } from 'three/webgpu'
import { addLedgeHeap } from './add-ledge-heap'
import type { CapBuffers } from './cap-buffers'
import type { LedgeSnow } from './ledge-snow'
import { pickHeapShape } from './pick-heap-shape'
import type { GroundShape } from './shape-ground-snow'
import type { SnowPoint, SnowSheet } from './snow-sheet'
import type { Steps } from './steps'

/** How light drifts are, 0-1: as light as the snow on the ground around them */
const level = 0.5
/** Ledges, and corners on the ground, filled in one step */
const [ledgesPerStep, cornersPerStep] = [32, 8192]
const normal = new Vector3()
const [ahead, aside] = [new Vector3(), new Vector3()]

/** Snow on tops, in sheets and on the ground as one mesh. The material multiplies the first three of `cap`, the way out and up, with a height of its own, which is `lift` near the walker; the fourth is the direction away from a wall close by, as an angle above 0, or 0; `soil` holds how dirty the snow is or, below 0, how far the ground shows, how much light reaches it and on the ground 1 to 2 for how far it looks like the snow there; `unrolled` is the place in the picture of the snow, metres along the surface, on the ground the place itself */
export function* createCapGeometry({ ledges, sheets, ground, lift }: { ledges: LedgeSnow[]; sheets: SnowSheet[]; ground: GroundShape; lift: number }): Steps<BufferGeometry> {
  const shapes = ledges.map(pickHeapShape)
  const piled = shapes.reduce((sum, { lines, columns }) => sum + lines.length * columns.length, 0)
  const above = piled + sheets.reduce((sum, { rows }) => sum + rows.length * rows[0].length, 0)
  const count = above + ground.count
  const heaped = shapes.reduce((sum, { indices }) => sum + indices.length, 0)
  const corners = heaped + sheets.reduce((sum, { rows }) => sum + (rows.length - 1) * (rows[0].length - 1) * 6, 0)
  const total = corners + ground.indices.length
  const buffers: CapBuffers = { positions: new Float32Array(count * 3), normals: new Float32Array(count * 3), caps: new Float32Array(count * 4), soil: new Float32Array(count * 3), unrolled: new Float32Array(count * 2), indices: count > 65535 ? new Uint32Array(total) : new Uint16Array(total) }
  yield
  let next = 0
  let at = 0
  for (const [n, snow] of ledges.entries()) {
    const shape = shapes[n]
    addLedgeHeap({ snow, shape, first: next, at, lift, buffers })
    next += shape.lines.length * shape.columns.length
    at += shape.indices.length
    if (n % ledgesPerStep === 0) yield
  }
  for (const sheet of sheets) {
    addSheet({ sheet, first: next, at, lift, buffers })
    next += sheet.rows.length * sheet.rows[0].length
    at += (sheet.rows.length - 1) * (sheet.rows[0].length - 1) * 6
    yield
  }
  yield* addGround({ ground, first: above, at, lift, buffers })
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(buffers.positions, 3))
  geometry.setAttribute('normal', new BufferAttribute(buffers.normals, 3))
  geometry.setAttribute('cap', new BufferAttribute(buffers.caps, 4))
  geometry.setAttribute('soil', new BufferAttribute(buffers.soil, 3))
  geometry.setAttribute('unrolled', new BufferAttribute(buffers.unrolled, 2))
  geometry.setIndex(new BufferAttribute(buffers.indices, 1))
  geometry.computeBoundingSphere()
  return geometry
}

function* addGround({ ground, first, at, lift, buffers: { positions, normals, caps, soil, unrolled, indices } }: { ground: GroundShape; first: number; at: number; lift: number; buffers: CapBuffers }): Steps<void> {
  positions.set(ground.positions, first * 3)
  normals.set(ground.normals, first * 3)
  soil.set(ground.soil, first * 3)
  unrolled.set(ground.places, first * 2)
  yield
  for (let v = 0; v < ground.count; v++) {
    const [to, from] = [(first + v) * 4, v * 3]
    caps[to] = ground.ways[from] / lift
    caps[to + 1] = ground.ways[from + 1] / lift
    caps[to + 2] = ground.ways[from + 2] / lift
    if (v % cornersPerStep === 0) yield
  }
  for (let i = 0; i < ground.indices.length; i++) indices[at + i] = first + ground.indices[i]
  yield
}

function addSheet({ sheet: { rows, soil: dirt, wall }, first, at, lift, buffers: { positions, normals, caps, soil, unrolled, indices } }: { sheet: SnowSheet; first: number; at: number; lift: number; buffers: CapBuffers }) {
  const wide = rows[0].length
  const [middle, half] = [rows[0][Math.floor(wide / 2)], Math.floor(wide / 2)]
  const across = rows.map((row) => measure(row))
  const along = measure(rows.map((row) => row[half]))
  const isTurned = turns({ a: rows[0][0], b: rows[0][1], c: rows[1][0] })
  rows.forEach((row, r) => row.forEach((point, k) => {
    const v = first + r * wide + k
    positions.set([point.x, point.y, point.z], v * 3)
    caps.set([point.outX / lift, point.outZ / lift, point.up / lift, wall ?? 0], v * 4)
    soil.set([dirt[r], level, 0], v * 3)
    unrolled.set([middle.x + along[r], middle.z + across[r][k] - across[r][half]], v * 2)
    toSurface({ target: ahead, from: row[Math.max(k - 1, 0)], to: row[Math.min(k + 1, wide - 1)] })
    toSurface({ target: aside, from: rows[Math.max(r - 1, 0)][k], to: rows[Math.min(r + 1, rows.length - 1)][k] })
    normal.crossVectors(ahead, aside).normalize()
    if (isTurned) normal.negate()
    // rows that meet in one place have no direction
    if (normal.lengthSq() < 0.5) normal.set(0, 1, 0)
    normal.toArray(normals, v * 3)
    if (r === rows.length - 1 || k === wide - 1) return
    indices.set([v, isTurned ? v + wide : v + 1, isTurned ? v + 1 : v + wide, v + 1, isTurned ? v + wide : v + wide + 1, isTurned ? v + wide + 1 : v + wide], at + (r * (wide - 1) + k) * 6)
  }))
}

/** Metres along a line of points on the surface */
function measure(line: SnowPoint[]) {
  const lengths = [0]
  for (let i = 1; i < line.length; i++) {
    toSurface({ target: ahead, from: line[i - 1], to: line[i] })
    lengths.push(lengths[i - 1] + ahead.length())
  }
  return lengths
}

function toSurface({ target, from, to }: { target: Vector3; from: SnowPoint; to: SnowPoint }) {
  target.set(to.x + to.outX - from.x - from.outX, to.y + to.up - from.y - from.up, to.z + to.outZ - from.z - from.outZ)
}

interface Place { x: number; z: number }

/** Whether rows and columns run clockwise seen from above; the same everywhere on a sheet, also where it hangs over */
function turns({ a, b, c }: { a: Place; b: Place; c: Place }) {
  return (b.z - a.z) * (c.x - a.x) - (b.x - a.x) * (c.z - a.z) < 0
}
