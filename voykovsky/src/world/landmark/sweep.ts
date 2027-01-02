import type { Color, Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import { extrude } from './extrude'

/** Paths with more points than this are arcs and shaded smoothly along their run */
const arcFrom = 8
const smallSize = 0.12

/** Profile [side, h] pulled along a flat path [a, b] and mitred at its bends; side grows to the left of the path; isMirrored tells that a, b and h follow the left hand */
export function sweep({ builder, colour, path, shape, isClosed = false, isMirrored = false, toPoint }: { builder: MeshBuilder; colour: Color; path: number[][]; shape: number[][]; isClosed?: boolean; isMirrored?: boolean; toPoint: (a: number, b: number, h: number) => Vector3 }) {
  const normals = path.map((_, i) => findMitre({ path, i, isClosed }))
  const lines = shape.map(([side, h]) => path.map(([a, b], i) => toPoint(a + normals[i][0] * side, b + normals[i][1] * side, h)))
  if (isClosed) for (const line of lines) line.push(line[0])
  const { isSmall: wasSmall } = builder
  const reach = shape.reduce(([low, high], [side, h]) => [Math.min(low, side, h), Math.max(high, side, h)], [Infinity, -Infinity])
  builder.isSmall ||= reach[1] - reach[0] < smallSize
  let v = 0
  for (let k = 1; k < shape.length; k++) {
    const next = v + Math.hypot(shape[k][0] - shape[k - 1][0], shape[k][1] - shape[k - 1][1])
    if (path.length > arcFrom) builder.grid({ points: [lines[k - 1], lines[k]], colour })
    else addStrips({ builder, colour, low: lines[k - 1], high: lines[k], v: [v, next] })
    v = next
  }
  if (!isClosed) addEnds({ builder, colour, path, normals, shape, isMirrored, toPoint })
  builder.isSmall = wasSmall
}

function addStrips({ builder, colour, low, high, v }: { builder: MeshBuilder; colour: Color; low: Vector3[]; high: Vector3[]; v: number[] }) {
  let run = 0
  for (let i = 1; i < low.length; i++) {
    const next = run + low[i].distanceTo(low[i - 1])
    builder.quad(low[i - 1], low[i], high[i], high[i - 1], [run, v[0], next, v[1]], colour)
    run = next
  }
}

function addEnds({ builder, colour, path, normals, shape, isMirrored, toPoint }: { builder: MeshBuilder; colour: Color; path: number[][]; normals: number[][]; shape: number[][]; isMirrored: boolean; toPoint: (a: number, b: number, h: number) => Vector3 }) {
  for (const [at, isStart] of [[0, true], [path.length - 1, false]] as const) {
    const [[a, b], [na, nb]] = [path[at], normals[at]]
    // the outline of the profile looks along the path at its end and against it at its start
    extrude({ builder, colour, outline: shape, from: 0, to: 0, parts: 'front', toPoint: (side, h) => toPoint(a + na * side, b + nb * side, h), isFlipped: isStart !== isMirrored })
  }
}

/** Direction to the left at a point of the path, longer at bends so that both strips meet */
function findMitre({ path, i, isClosed }: { path: number[][]; i: number; isClosed: boolean }) {
  const count = path.length
  const before = isClosed || i > 0 ? leftOf(path[(i + count - 1) % count], path[i]) : undefined
  const after = isClosed || i < count - 1 ? leftOf(path[i], path[(i + 1) % count]) : undefined
  const [p, q] = [before ?? after, after ?? before]
  if (!p || !q) throw new Error('A profile needs a path of two points')
  const share = 1 / Math.max(1 + p[0] * q[0] + p[1] * q[1], 0.3)
  return [(p[0] + q[0]) * share, (p[1] + q[1]) * share]
}

function leftOf([a, b]: number[], [c, d]: number[]) {
  const length = Math.hypot(c - a, d - b) || 1
  return [(b - d) / length, (c - a) / length]
}
