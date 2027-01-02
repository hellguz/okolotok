import type { Node } from 'three/webgpu'
import { float, floor, int, mix, uint, vec2, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { courseRange, flowCells, waterCells, waterMap } from './water-size'

/** Water of the baked map at a place, in 0-1: puddle, flood, stream and behind a kerb. Blended between four cells: the grain of the ground, which add-water.ts lays over it, hides the corners */
export function readWaterMap({ environment, at }: { environment: Environment; at: Node<'vec2'> }) {
  const { cell, columns, rows } = waterMap
  return blendCells({ environment, at, cell, across: columns, down: rows, first: 0 })
}

/** The way down along x and z, its length from .42 to 1 the pace, and the dirt that water finds there; close to a drain the way is the distance to it in units of 3 m */
export function readWaterFlow({ environment, at }: { environment: Environment; at: Node<'vec2'> }) {
  const { cell, columns, rows } = waterMap
  const found = blendCells({ environment, at, cell: cell * 2, across: columns / 2, down: rows / 2, first: waterCells })
  return vec4(found.xy.mul(2).sub(1), found.z, 0)
}

/** The four cells of the course around a place: seconds and metres across as shares of courseRange, the metres to a wheel, and the metres from the place to the middle of each cell; share is the place between them, trust how far waves may be shown there */
export function readCourseCells({ environment, at }: { environment: Environment; at: Node<'vec2'> }) {
  const [across, down] = [waterMap.columns / 2, waterMap.rows / 2]
  const { corner, share } = findCorner({ at, cell: waterMap.cell * 2 })
  const cells = corners.map(([x, y]) => {
    const near = corner.add(vec2(x, y)).clamp(vec2(0), vec2(across - 1, down - 1))
    const packed = readWord({ environment, number: near.x.add(near.y.mul(across)).add(waterCells + flowCells) })
    return {
      turns: vec2(readBits({ packed, from: 0, count: 8 }), readBits({ packed, from: 8, count: 8 })).div(256),
      wheel: vec2(readBits({ packed, from: 16, count: 6 }), readBits({ packed, from: 22, count: 6 })).div(31.5).sub(1).mul(courseRange.wheel),
      trust: readBits({ packed, from: 28, count: 4 }).div(15),
      away: vec2(x, y).sub(share).mul(waterMap.cell * 2),
    }
  })
  const [a, b, c, d] = cells.map(({ trust }) => trust)
  return { cells, share, trust: mix(mix(a, b, share.x), mix(c, d, share.x), share.y) }
}

const corners = [[0, 0], [1, 0], [0, 1], [1, 1]]

function findCorner({ at, cell }: { at: Node<'vec2'>; cell: number }) {
  const place = at.add(vec2(waterMap.halfX, waterMap.halfZ)).div(cell).sub(0.5).toVar()
  const corner = floor(place).toVar()
  return { corner, share: place.sub(corner).toVar() }
}

function blendCells({ environment, at, cell, across, down, first }: { environment: Environment; at: Node<'vec2'>; cell: number; across: number; down: number; first: number }) {
  const { corner, share } = findCorner({ at, cell })
  const [a, b, c, d] = corners.map(([x, y]) => {
    const near = corner.add(vec2(x, y)).clamp(vec2(0), vec2(across - 1, down - 1))
    return readCell({ environment, number: near.x.add(near.y.mul(across)).add(first) })
  })
  return mix(mix(a, b, share.x), mix(c, d, share.x), share.y)
}

function readCell({ environment, number }: { environment: Environment; number: Node<'float'> }): Node<'vec4'> {
  const packed = readWord({ environment, number })
  return vec4(readBits({ packed, from: 0, count: 8 }), readBits({ packed, from: 8, count: 8 }), readBits({ packed, from: 16, count: 8 }), readBits({ packed, from: 24, count: 8 })).div(255)
}

function readWord({ environment, number }: { environment: Environment; number: Node<'float'> }) {
  return uint(environment.cover.water.element(int(number))).toVar()
}

function readBits({ packed, from, count }: { packed: Node<'uint'>; from: number; count: number }) {
  return float(packed.shiftRight(from).bitAnd(2 ** count - 1))
}
