import type { FacadeJob, Layer } from '../facade-job'
import { scatter } from '../scatter'
import { markTints } from './mark-tints'
import { spotSeed } from './spot-seed'

/** Water runs off glazed walls in thinner threads and leaves less behind */
const glazed = new Set<Layer>(['tile', 'largeTile', 'ceramic', 'facing', 'mixedCeramic', 'mosaic', 'granite'])

/** Most sills keep the wall clean; some drip at one end, and a few leak along their whole length. rect holds u0, u1 and the height of the lip */
export function addSillDirt({ job: { face, traces, soiling }, rect: [u0, u1, y], skin }: { job: FacadeJob; rect: number[]; skin: Layer }) {
  const seed = spotSeed(face.point(u0, y, 0))
  const [thin, faint] = glazed.has(skin) ? [0.7, 0.8] : [1, 1]
  if (scatter(seed, 1) < 0.28 * soiling) traces.addMark({ a: face.point(u0, y, 0), b: face.point(u1, y, 0), height: 0.3 + 0.35 * scatter(seed, 2), kind: 'fringe', chance: scatter(seed, 3), tint: markTints.run, strength: (0.3 + 0.45 * scatter(seed, 4)) * faint, path: 0.4 })
  for (const [i, end] of [u0 + 0.03, u1 - 0.03].entries()) {
    const own = scatter(seed, 10 + i)
    if (own > 0.18 * soiling) continue
    const half = (0.16 + 0.24 * scatter(own, 1)) * thin
    const isRusty = scatter(own, 6) < 0.1
    traces.addMark({ a: face.point(end - half, y, 0), b: face.point(end + half, y, 0), height: 0.6 + 1.9 * scatter(own, 2) ** 2, kind: isRusty ? 'tongue' : scatter(own, 3) < 0.55 ? 'threads' : 'cluster', chance: scatter(own, 4), tint: isRusty ? markTints.rust : markTints.run, strength: (0.45 + 0.5 * scatter(own, 5)) * faint, path: 0.6 })
  }
  if (scatter(seed, 20) > 0.04 * soiling) return
  const middle = u0 + (u1 - u0) * (0.3 + 0.4 * scatter(seed, 21))
  const half = (0.4 + 0.4 * scatter(seed, 22)) * thin
  traces.addMark({ a: face.point(middle - half, y, 0), b: face.point(middle + half, y, 0), height: 1 + 1.3 * scatter(seed, 23), kind: 'curtain', chance: scatter(seed, 24), tint: markTints.run, strength: (0.5 + 0.4 * scatter(seed, 25)) * faint, path: 0.7 })
}
