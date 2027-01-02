import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import { markTints } from './mark-tints'
import { spotSeed } from './spot-seed'

/** Share of balconies with a dirty front; the big houses of brick and panels were never cleaned, those along the avenue were */
const shares = { stalinist: 0.15, brick: 0.8, panel: 0.8, public: 0.1, small: 0.2 }

/** Dirt that runs down the front of a balcony from its rail, and rust from the screws of its sheets; y is the rail, d the front */
export function addParapetDirt({ job: { face, traces, soiling, building }, from, to, y, d }: { job: FacadeJob; from: number; to: number; y: number; d: number }) {
  const seed = spotSeed(face.point(to, y, d))
  if (scatter(seed, 1) > shares[building.style] * soiling) return
  traces.addMark({ a: face.point(from, y, d), b: face.point(to, y, d), height: 0.5 + 0.6 * scatter(seed, 2), kind: 'fringe', chance: scatter(seed, 3), tint: markTints.run, strength: 0.55 + 0.4 * scatter(seed, 4), path: 0.5, isCut: true })
  // from the long strip, not one of the few clouds: fronts hang above each other, where a second copy shows at once
  if (scatter(seed, 5) < 0.5) traces.addMark({ a: face.point(from, y, d), b: face.point(to, y, d), height: 1.05, kind: 'fringe', chance: scatter(seed, 6), tint: markTints.soot, strength: 0.55 + 0.45 * scatter(seed, 7), isCut: true })
  if (scatter(seed, 8) > 0.45) return
  const at = from + (to - from) * (0.1 + 0.8 * scatter(seed, 9))
  traces.addMark({ a: face.point(at - 0.2, y - 0.15, d), b: face.point(at + 0.2, y - 0.15, d), height: 0.6 + 0.3 * scatter(seed, 10), kind: scatter(seed, 11) < 0.5 ? 'tongue' : 'threads', chance: scatter(seed, 12), tint: markTints.rust, strength: 0.45 + 0.4 * scatter(seed, 13), path: 0.5 })
}
