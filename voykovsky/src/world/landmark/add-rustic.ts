import type { Face } from '../../geometry/face'
import type { RusticPiece } from './landmark'
import type { LandmarkJob, Paint } from './landmark-job'
import { pickPaint } from './pick-paint'

/** Banded ashlar: courses with a slanted groove between them */
export function addRustic({ job, piece: { rect: [u0, u1, y0, y1], holes, joints, d = 0, groove, gap, reveal, finish } }: { job: LandmarkJob; piece: RusticPiece }) {
  const paint = pickPaint(job, finish)
  const { face } = job
  const cuts = [y0, ...joints.filter((y) => y > y0 && y < y1), y1]
  for (let i = 1; i < cuts.length; i++) {
    const low = cuts[i - 1] + (i > 1 ? gap / 2 : 0)
    const high = cuts[i] - (i < cuts.length - 1 ? gap / 2 : 0)
    const edges = [low, ...holes.flatMap(([, , a, b]) => [a, b]).filter((y) => y > low && y < high), high].toSorted((a, b) => a - b)
    for (let k = 1; k < edges.length; k++) for (const [from, to] of findFree({ u0, u1, holes, low: edges[k - 1], high: edges[k] })) face.panel({ ...paint, rect: [from, to, edges[k - 1], edges[k]], d, uv: [from, edges[k - 1], to, edges[k]] })
    if (i < cuts.length - 1) for (const [from, to] of findFree({ u0, u1, holes, low: high, high: high + gap })) addGroove({ face, paint, from, to, low: high, high: high + gap, d, depth: groove })
  }
  for (const hole of holes) addReveal({ face, paint, hole, d, reveal })
}

function findFree({ u0, u1, holes, low, high }: { u0: number; u1: number; holes: number[][]; low: number; high: number }) {
  const middle = (low + high) / 2
  const cut = holes.filter(([, , a, b]) => a < middle && b > middle).toSorted((a, b) => a[0] - b[0])
  const starts = [u0, ...cut.map((hole) => hole[1])]
  return starts.map((start, i) => [start, cut[i]?.[0] ?? u1]).filter(([start, end]) => end - start > 0.001)
}

function addGroove({ face, paint: { builder, colour }, from, to, low, high, d, depth }: { face: Face; paint: Paint; from: number; to: number; low: number; high: number; d: number; depth: number }) {
  const middle = (low + high) / 2
  builder.quad(face.point(from, low, d), face.point(to, low, d), face.point(to, middle, d - depth), face.point(from, middle, d - depth), [from, low, to, middle], colour)
  builder.quad(face.point(from, middle, d - depth), face.point(to, middle, d - depth), face.point(to, high, d), face.point(from, high, d), [from, middle, to, high], colour)
}

function addReveal({ face, paint: { builder, colour }, hole: [u0, u1, y0, y1], d, reveal }: { face: Face; paint: Paint; hole: number[]; d: number; reveal: number }) {
  const back = d - reveal
  builder.quad(face.point(u0, y0, d), face.point(u0, y0, back), face.point(u0, y1, back), face.point(u0, y1, d), [0, y0, reveal, y1], colour)
  builder.quad(face.point(u1, y0, back), face.point(u1, y0, d), face.point(u1, y1, d), face.point(u1, y1, back), [0, y0, reveal, y1], colour)
  builder.quad(face.point(u0, y1, back), face.point(u1, y1, back), face.point(u1, y1, d), face.point(u0, y1, d), [u0, 0, u1, reveal], colour)
  builder.quad(face.point(u0, y0, d), face.point(u1, y0, d), face.point(u1, y0, back), face.point(u0, y0, back), [u0, 0, u1, reveal], colour)
}
