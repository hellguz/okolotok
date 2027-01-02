import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import { addRaisedPanel } from './add-raised-panel'
import type { MasonryDetail } from './wall-detail'

/** Shortest block beside an opening; anything shorter joins its neighbour */
const shortest = 0.28
/** Lowest strip of a block above or below an opening */
const lowest = 0.09

/** Courses of raised blocks or slabs with real joints that keep clear of windows and doors */
export function addMasonry({ job: { face, layers }, item }: { job: FacadeJob; item: MasonryDetail }) {
  const { at, courses, d, joint, bevel, layer = 'plaster', tone = 0 } = item
  const base = new Color(item.colour)
  const cuts = item.cuts ?? []
  courses.forEach(([low, high], row) => {
    for (const [from, to] of freeSpans({ at, cuts, low, high })) {
      const middle = (from + to) / 2
      const holes = cuts.filter(([a, b, c, e]) => a < middle && b > middle && c < high && e > low)
      const strips = holes.length ? [[low, Math.min(...holes.map((hole) => hole[2]))], [Math.max(...holes.map((hole) => hole[3])), high]] : [[low, high]]
      for (const [y0, y1] of strips) {
        if (y1 - y0 < lowest) continue
        for (const [u0, u1] of splitSpan({ from, to, length: item.length, shift: row * (item.stagger ?? 0.5) })) {
          const colour = base.clone().multiplyScalar(1 + (scatter(Math.round(u0 * 10) + row * 31, 5) - 0.5) * tone)
          addRaisedPanel({ builder: layers[layer], face, rect: [u0 + joint / 2, u1 - joint / 2, y0 + joint / 2, y1 - joint / 2], d, bevel, colour })
        }
      }
    }
  })
}

/** Pieces of a course between the sides of all openings that reach into it */
function freeSpans({ at: [from, to], cuts, low, high }: { at: number[]; cuts: number[][]; low: number; high: number }) {
  const sides = cuts.filter(([, , c, e]) => c < high && e > low).flatMap(([a, b]) => [a, b]).filter((u) => u > from && u < to)
  const places = [from, ...sides.sort((a, b) => a - b), to]
  return places.slice(1).map((end, i) => [places[i], end]).filter(([a, b]) => b - a > 0.06)
}

/** Joints follow one lattice along the whole wall */
function splitSpan({ from, to, length, shift }: { from: number; to: number; length: number; shift: number }) {
  const first = Math.ceil(from / length - shift)
  const joints = Array.from({ length: Math.max(Math.ceil((to - from) / length) + 1, 0) }, (_, i) => (first + i + shift) * length).filter((u) => u > from + shortest && u < to - shortest)
  const places = [from, ...joints, to]
  return places.slice(1).map((end, i) => [places[i], end])
}
