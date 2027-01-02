import { scatter } from '../scatter'
import type { TilesPiece } from './landmark'
import type { LandmarkJob } from './landmark-job'
import { pickPaint } from './pick-paint'

/** How far the joints and the stained slabs lie in front of the wall */
const [jointOut, stainOut] = [0.006, 0.004]

/** Grid of joints as flat strips on a wall, and single slabs of another colour */
export function addTiles({ job, piece }: { job: LandmarkJob; piece: TilesPiece }) {
  const { rect: [u0, u1, y0, y1], holes, size, joint, finish, stain } = piece
  const { builder, colour } = pickPaint(job, finish)
  const [columns, rows] = [Math.round((u1 - u0) / size), Math.round((y1 - y0) / size)]
  const [wide, tall] = [(u1 - u0) / columns, (y1 - y0) / rows]
  const half = joint / 2
  for (let k = 1; k < rows; k++) {
    const y = y0 + tall * k
    const gaps = findGaps({ from: u0, to: u1, blocks: holes.filter(([, , low, high]) => low < y && y < high).map(([a, b]) => [a, b]) })
    for (const [a, b] of gaps) job.face.panel({ builder, rect: [a, b, y - half, y + half], uv: [a, y - half, b, y + half], d: jointOut, colour })
  }
  for (let k = 1; k < columns; k++) {
    const u = u0 + wide * k
    const gaps = findGaps({ from: y0, to: y1, blocks: holes.filter(([a, b]) => a < u && u < b).map(([, , low, high]) => [low, high]) })
    for (const [a, b] of gaps) job.face.panel({ builder, rect: [u - half, u + half, a, b], uv: [u - half, a, u + half, b], d: jointOut, colour })
  }
  if (stain) addStains({ job, piece, wide, tall, columns, rows, stain })
}

function addStains({ job, piece: { rect: [u0, , y0], holes }, wide, tall, columns, rows, stain }: { job: LandmarkJob; piece: TilesPiece; wide: number; tall: number; columns: number; rows: number; stain: { finish: string; share: number } }) {
  const { builder, colour } = pickPaint(job, stain.finish)
  for (let i = 0; i < columns; i++) for (let k = 0; k < rows; k++) {
    if (scatter(0.37, i * 131 + k * 17) > stain.share) continue
    const [a, b, low, high] = [u0 + wide * i, u0 + wide * (i + 1), y0 + tall * k, y0 + tall * (k + 1)]
    if (holes.some(([left, right, sill, head]) => left < b && a < right && sill < high && low < head)) continue
    job.face.panel({ builder, rect: [a, b, low, high], uv: [a, low, b, high], d: stainOut, colour })
  }
}

/** What is left of a line between the holes on it */
function findGaps({ from, to, blocks }: { from: number; to: number; blocks: number[][] }) {
  const spots = [from, ...blocks.sort((a, b) => a[0] - b[0]).flat(), to]
  return Array.from({ length: spots.length / 2 }, (_, i) => [spots[i * 2], spots[i * 2 + 1]]).filter(([a, b]) => b - a > 0.02)
}
