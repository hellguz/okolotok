import type { FacadeJob } from './facade-job'
import { groundAt } from './ground-at'
import { scatter } from './scatter'
import { markTints } from './weathering/mark-tints'
import type { MarkKind } from './weathering/pick-mark-shape'
import { spotSeed } from './weathering/spot-seed'

/** Longest piece of wall whose foot counts as straight */
const piece = 10
/** How far the marks reach into the ground, which is not quite even */
const sunk = 0.08

interface FootMark { kind: MarkKind; height: number; tint: number[]; strength: number; path?: number }

/** Mud that rain throws up, rising damp with an uneven upper edge, and algae or salt where it never dries */
export function addFootDirt(job: FacadeJob) {
  const { face, traces, soiling, party } = job
  if (party) return
  const seed = spotSeed(face.point(0, 0, 0))
  const count = Math.ceil(face.length / piece)
  for (const [k, { height, ...look }] of planFoot({ seed, soiling, isShaded: face.out.z < -0.3 }).entries())
    for (let i = 0; i < count; i++) {
      const stops = [i, i + 1].map((step) => (face.length * step) / count)
      const [a, b] = stops.map((u) => face.point(u, groundAt(job, u) - sunk + height, 0.06))
      traces.addMark({ a, b, height, chance: 0, start: scatter(seed, 20 + k) * 50 + stops[0], ...look })
    }
}

function planFoot({ seed, soiling, isShaded }: { seed: number; soiling: number; isShaded: boolean }) {
  const marks: FootMark[] = [{ kind: 'splashes', height: 0.6 + 0.6 * scatter(seed, 1), tint: markTints.mud, strength: Math.min(0.35 + 0.55 * soiling, 0.95) }]
  if (scatter(seed, 2) < 0.7 * soiling) marks.push({ kind: 'tide', height: 0.9 + 1.3 * scatter(seed, 3), tint: markTints.damp, strength: 0.45 + 0.45 * scatter(seed, 4), path: 0.9 })
  if (scatter(seed, 5) < (isShaded ? 0.55 : 0.08) * soiling) marks.push({ kind: 'growth', height: 0.35 + 0.5 * scatter(seed, 6), tint: markTints.algae, strength: 0.4 + 0.4 * scatter(seed, 7), path: 0.5 })
  else if (scatter(seed, 8) < 0.25 * soiling) marks.push({ kind: 'growth', height: 0.6 + 0.6 * scatter(seed, 9), tint: markTints.salt, strength: 0.4 + 0.4 * scatter(seed, 10) })
  return marks
}
