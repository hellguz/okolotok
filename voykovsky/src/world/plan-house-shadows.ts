import { BufferAttribute, type TypedArray } from 'three/webgpu'
import { sortIntoCells, type MapCell } from '../culling/sort-into-cells'
import { weldCorners } from '../culling/weld-corners'
import type { Area } from './area'
import { createHouseBodies, type HouseBody } from './create-house-bodies'

/** Metres of the squares in which the shadows are drawn */
const squareSize = 280
/** Triangles that stand out less than this from a wall throw no shadow that could be seen from afar, where one dot of the shadow map is 18 cm wide */
const least = 0.12
/** Metres of the squares that remember which houses are close */
const searchSize = 8

/** Corners of a mesh and the triangles between them */
interface Part { positions: TypedArray; index: Uint32Array }

/** Corners and triangles that throw shadows, the triangles sorted into squares of the map */
export interface ShadowSquares { positions: Float32Array; index: Uint32Array; cells: MapCell[] }

/** Shadows of all houses as numbers: the closed bodies for the surroundings of the walker, and with what stands out from the walls for the distance */
export interface HouseShadowPlan { close: ShadowSquares; far: ShadowSquares }

/** Works out the shadows that createHouseShadows draws; needs neither the page nor the graphics chip. parts are the corners and triangles of everything that is built onto the houses */
export function planHouseShadows({ area, parts }: { area: Area; parts: Part[] }): HouseShadowPlan {
  const { positions: walls, bodies } = createHouseBodies({ area })
  const body = { positions: walls, index: Uint32Array.from({ length: walls.length / 3 }, (_, i) => i) }
  const details = parts.map((part) => ({ ...part, index: findOutside({ ...part, bodies }) }))
  return { close: sortIntoSquares(body), far: sortIntoSquares(merge([...details, body])) }
}

function sortIntoSquares({ positions, index }: { positions: Float32Array; index: Uint32Array }): ShadowSquares {
  const sorted = sortIntoCells({ positions: new BufferAttribute(positions, 3), near: index, size: squareSize })
  return { positions, index: sorted.index, cells: sorted.cells }
}

/** Leaves out what lies within the body of a house, which already keeps the light off everything behind it */
function findOutside({ positions, index, bodies }: Part & { bodies: HouseBody[] }) {
  const boxes = bodies.map(toBox)
  const nearby = new Map<number, Box[]>()
  const outside = new Uint8Array(positions.length / 3)
  let last = boxes[0]
  for (let i = 0; i < outside.length; i++) {
    const x = positions[i * 3]
    const y = positions[i * 3 + 1]
    const z = positions[i * 3 + 2]
    // neighbours in the list mostly belong to one house
    if (holds(last, x, y, z)) continue
    const column = Math.floor(x / searchSize)
    const row = Math.floor(z / searchSize)
    const key = column * 10000 + row
    let near = nearby.get(key)
    if (!near) nearby.set(key, near = findNear({ boxes, column, row }))
    outside[i] = 1
    for (const box of near) {
      if (box === last || !holds(box, x, y, z)) continue
      last = box
      outside[i] = 0
      break
    }
  }
  const kept = new Uint32Array(index.length)
  let count = 0
  for (let i = 0; i < index.length; i += 3) {
    if (!outside[index[i]] && !outside[index[i + 1]] && !outside[index[i + 2]]) continue
    for (let k = 0; k < 3; k++) kept[count++] = index[i + k]
  }
  return kept.slice(0, count)
}

/** A body with its limits, all a little wider so that they hold what stands out only slightly */
interface Box extends HouseBody { west: number; east: number; north: number; south: number }

function toBox(body: HouseBody): Box {
  const [xs, zs] = [body.points.map(([x]) => x), body.points.map(([, z]) => z)]
  return { ...body, top: body.top + least, west: Math.min(...xs) - least, east: Math.max(...xs) + least, north: Math.min(...zs) - least, south: Math.max(...zs) + least }
}

/** Houses that reach into a square of the search */
function findNear({ boxes, column, row }: { boxes: Box[]; column: number; row: number }) {
  return boxes.filter(({ west, east, north, south }) => west < (column + 1) * searchSize && east > column * searchSize && north < (row + 1) * searchSize && south > row * searchSize)
}

/** Inside an outline or close to it; called for every corner of the town, so without an object around the numbers */
function holds(box: Box, x: number, y: number, z: number) {
  if (x < box.west || x > box.east || z < box.north || z > box.south || y > box.top) return false
  const { points } = box
  let isIn = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const ax = points[i][0], az = points[i][1]
    const dx = points[j][0] - ax, dz = points[j][1] - az
    const t = Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0), 1)
    if ((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2 < least * least) return true
    if (az > z !== az + dz > z && x < (dx * (z - az)) / dz + ax) isIn = !isIn
  }
  return isIn
}

/** One list of corners with only those that are used */
function merge(parts: Part[]) {
  const index = new Uint32Array(parts.reduce((sum, part) => sum + part.index.length, 0))
  const positions = new Float32Array(index.length * 3)
  let [corners, at] = [0, 0]
  for (const { positions: all, index: own } of parts) {
    const places = new Int32Array(all.length / 3).fill(-1)
    for (const corner of own) {
      if (places[corner] < 0) {
        for (let k = 0; k < 3; k++) positions[corners * 3 + k] = all[corner * 3 + k]
        places[corner] = corners++
      }
      index[at++] = places[corner]
    }
  }
  // a shadow needs no more than places, so the three corners that a box has in each of its own become one
  const welded = weldCorners({ lists: { position: { array: positions.slice(0, corners * 3), itemSize: 3, isNormalized: false } }, triangles: [index] }).position.array
  if (!(welded instanceof Float32Array)) throw new Error('Welded places have changed their kind')
  return { positions: welded, index }
}
