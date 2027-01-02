import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import { markTints } from './mark-tints'
import { spotSeed } from './spot-seed'

/** Water drips from the front edge of a balcony, brings lime out of its slab, and leaves the wall below it dry and sooty; y is the top of the slab, d its front */
export function addSlabDirt({ job: { face, traces, soiling }, from, to, y, d, height = 0.14 }: { job: FacadeJob; from: number; to: number; y: number; d: number; height?: number }) {
  const seed = spotSeed(face.point(from, y, d))
  traces.addMark({ a: face.point(from, y + 0.02, d), b: face.point(to, y + 0.02, d), height: 0.4 + 0.4 * scatter(seed, 1), kind: 'fringe', chance: scatter(seed, 2), tint: markTints.run, strength: (0.6 + 0.6 * scatter(seed, 3)) * soiling, path: 0.6, isCut: true })
  if (scatter(seed, 4) < 0.8) traces.addMark({ a: face.point(from - 0.1, y - height, 0), b: face.point(to + 0.1, y - height, 0), height: 0.6 + 0.9 * scatter(seed, 5), kind: 'veil', chance: scatter(seed, 6), tint: markTints.soot, strength: (0.4 + 0.5 * scatter(seed, 7)) * soiling })
  if (scatter(seed, 8) > 0.3 * soiling) return
  const at = scatter(seed, 9) < 0.5 ? from + 0.05 : to - 0.05
  const tint = scatter(seed, 10) < 0.5 ? markTints.lime : markTints.rust
  traces.addMark({ a: face.point(at - 0.3, y - height, 0), b: face.point(at + 0.3, y - height, 0), height: 0.7 + 1.4 * scatter(seed, 11), kind: 'tongue', chance: scatter(seed, 12), tint, strength: 0.4 + 0.4 * scatter(seed, 13), path: 0.6 })
}
