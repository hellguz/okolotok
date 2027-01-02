import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import { markTints } from './mark-tints'

/** Air conditioners drip on the wall and rust at their brackets; u and y are the lower left corner */
export function addUnitDirt({ job: { face, traces, soiling }, u, y, seed }: { job: FacadeJob; u: number; y: number; seed: number }) {
  if (scatter(seed, 31) < 0.3) traces.addMark({ a: face.point(u + 0.65, y, 0), b: face.point(u + 1.1, y, 0), height: 0.9 + 1.8 * scatter(seed, 32), kind: 'threads', chance: scatter(seed, 33), tint: markTints.run, strength: 0.4 + 0.3 * scatter(seed, 34), path: 0.8 })
  if (scatter(seed, 35) < 0.25 * soiling) traces.addMark({ a: face.point(u - 0.06, y - 0.28, 0), b: face.point(u + 0.34, y - 0.28, 0), height: 0.4 + 0.7 * scatter(seed, 36), kind: 'tongue', chance: scatter(seed, 37) * 0.5, tint: markTints.rust, strength: 0.4 + 0.35 * scatter(seed, 38), path: 0.4 })
}
