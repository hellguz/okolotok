import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import { markTints } from './mark-tints'
import { spotSeed } from './spot-seed'

/** Height of one length of pipe, as in add-downpipe */
const pitch = 2.6

/** Downpipes leak at some of their joints, run over at the funnel and splash the wall at the foot */
export function addPipeDirt({ job: { face, traces, soiling }, u, low, high }: { job: FacadeJob; u: number; low: number; high: number }) {
  const seed = spotSeed(face.point(u, low, 0))
  for (let y = low + 1.6 + pitch, i = 0; y < high - 0.8; y += pitch, i++) {
    const own = scatter(seed, i)
    if (own > 0.14 * soiling) continue
    const isRusty = scatter(own, 1) < 0.45
    traces.addMark({ a: face.point(u - 0.3, y, 0), b: face.point(u + 0.3, y, 0), height: 1 + 2 * scatter(own, 2), kind: isRusty ? 'tongue' : 'cluster', chance: scatter(own, 3), tint: isRusty ? markTints.rust : markTints.run, strength: 0.4 + 0.4 * scatter(own, 4), path: 0.8 })
  }
  if (scatter(seed, 50) < 0.3 * soiling) traces.addMark({ a: face.point(u - 0.5, high, 0), b: face.point(u + 0.5, high, 0), height: 2 + 2.5 * scatter(seed, 51), kind: 'curtain', chance: scatter(seed, 52), tint: markTints.run, strength: 0.45 + 0.4 * scatter(seed, 53), path: 0.9 })
  if (scatter(seed, 54) < 0.7) traces.addMark({ a: face.point(u - 0.7, low + 0.6, 0.05), b: face.point(u + 0.7, low + 0.6, 0.05), height: 1.1, kind: 'cloud', chance: scatter(seed, 55), tint: markTints.damp, strength: 0.5 * Math.max(soiling, 0.4), path: 0.9 })
}
