import type { BufferAttribute } from 'three/webgpu'

/** Box along the axes, in metres */
export interface Box { west: number; east: number; bottom: number; top: number; north: number; south: number }

/** Triangles of one square of the map: their box, and where they are in the shared index; far is the version without fine parts, remote the one for a pixel or two per window bar. isFirst begins a piece that came on its own, see paged-mesh.ts */
export interface MapCell extends Box { key: number; nearStart: number; nearEnd: number; farStart: number; farEnd: number; remoteStart: number; remoteEnd: number; isFirst?: boolean }

/** Cells from the middle of the map to its rim, enough for everything that is built */
const half = 512
/** Every number of a column or row with its bits spread out, see findKey */
const spreads = Uint32Array.from({ length: half * 2 }, (_, value) => spread(value))

/** Sorts triangles by map squares along a curve that keeps neighbours together, so that a few ranges of one index show any part of the town. marks holds one number for every near triangle and comes back in their new order */
export function sortIntoCells({ positions, near, far, remote, marks, size }: { positions: BufferAttribute; near: Uint32Array; far?: Uint32Array; remote?: Uint32Array; marks?: Uint8Array; size: number }) {
  if (positions.itemSize !== 3 || positions.normalized || 'isInterleavedBufferAttribute' in positions) throw new Error('Triangles are sorted by plain positions of three numbers')
  const cells = new Map<number, MapCell>()
  const index = new Uint32Array(near.length + (far?.length ?? 0) + (remote?.length ?? 0))
  const sortedMarks = marks && new Uint8Array(marks.length)
  sortTriangles({ positions, from: near, to: index, offset: 0, size, marks, sortedMarks, onCell: ({ key, start, end }) => Object.assign(findCell({ cells, key }), { nearStart: start, nearEnd: end }) })
  if (far) sortTriangles({ positions, from: far, to: index, offset: near.length, size, onCell: ({ key, start, end }) => Object.assign(findCell({ cells, key }), { farStart: start, farEnd: end }) })
  if (remote) sortTriangles({ positions, from: remote, to: index, offset: near.length + (far?.length ?? 0), size, onCell: ({ key, start, end }) => Object.assign(findCell({ cells, key }), { remoteStart: start, remoteEnd: end }) })
  const sorted = [...cells.values()].sort((a, b) => a.key - b.key)
  for (const cell of sorted) {
    measure({ cell, positions, index, start: cell.nearStart, end: cell.nearEnd })
    measure({ cell, positions, index, start: cell.farStart, end: cell.farEnd })
    measure({ cell, positions, index, start: cell.remoteStart, end: cell.remoteEnd })
  }
  return { index, cells: sorted, marks: sortedMarks }
}

function sortTriangles({ positions, from, to, offset, size, marks, sortedMarks, onCell }: { positions: BufferAttribute; from: Uint32Array; to: Uint32Array; offset: number; size: number; marks?: Uint8Array; sortedMarks?: Uint8Array; onCell: (range: { key: number; start: number; end: number }) => void }) {
  const places = new Uint32Array(from.length / 3)
  const found = new Map<number, number>()
  const keys: number[] = []
  const counts: number[] = []
  const { array } = positions
  let [lastKey, place] = [-1, 0]
  for (let i = 0; i < places.length; i++) {
    const at = from[i * 3] * 3
    const key = findKey(array[at], array[at + 2], size)
    // triangles mostly follow others of the same square
    if (key !== lastKey) {
      place = found.get(key) ?? keys.length
      lastKey = key
    }
    if (place === keys.length) {
      found.set(key, place)
      keys.push(key)
      counts.push(0)
    }
    places[i] = place
    counts[place] += 3
  }
  const next = new Uint32Array(keys.length)
  let start = offset
  for (const key of [...keys].sort((a, b) => a - b)) {
    const own = found.get(key) ?? 0
    const end = start + counts[own]
    onCell({ key, start, end })
    next[own] = start
    start = end
  }
  for (let i = 0; i < places.length; i++) {
    const at = next[places[i]]
    to[at] = from[i * 3]
    to[at + 1] = from[i * 3 + 1]
    to[at + 2] = from[i * 3 + 2]
    if (marks && sortedMarks) sortedMarks[(at - offset) / 3] = marks[i]
    next[places[i]] = at + 3
  }
}

/** Place along a Z curve: the bits of column and row in turns */
function findKey(x: number, z: number, size: number) {
  const column = Math.floor(x / size) + half
  const row = Math.floor(z / size) + half
  if (!(column >= 0 && row >= 0 && column < half * 2 && row < half * 2)) throw new Error(`Something is built outside the map, at ${x}, ${z}`)
  return spreads[column] + spreads[row] * 2
}

function spread(value: number) {
  let result = 0
  for (let bit = 0; bit < 10; bit++) result += ((value >> bit) & 1) * 4 ** bit
  return result
}

function findCell({ cells, key }: { cells: Map<number, MapCell>; key: number }) {
  const cell = cells.get(key) ?? { key, west: Infinity, east: -Infinity, bottom: Infinity, top: -Infinity, north: Infinity, south: -Infinity, nearStart: 0, nearEnd: 0, farStart: 0, farEnd: 0, remoteStart: 0, remoteEnd: 0 }
  cells.set(key, cell)
  return cell
}

function measure({ cell, positions, index, start, end }: { cell: MapCell; positions: BufferAttribute; index: Uint32Array; start: number; end: number }) {
  const { array } = positions
  let { west, east, bottom, top, north, south } = cell
  for (let i = start; i < end; i++) {
    const at = index[i] * 3
    const x = array[at]
    const y = array[at + 1]
    const z = array[at + 2]
    if (x < west) west = x
    if (x > east) east = x
    if (y < bottom) bottom = y
    if (y > top) top = y
    if (z < north) north = z
    if (z > south) south = z
  }
  Object.assign(cell, { west, east, bottom, top, north, south })
}
