import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import { markTints } from './mark-tints'
import { spotSeed } from './spot-seed'

/** Metres of wall that share one try for each kind of mark */
const stretch = 9
/** Walls by a street with traffic take more soot */
const byStreet = 1.25

/** What belongs to the wall as a whole: dirt under cornices and string courses, soot in clouds, repairs near the ground and cracks */
export function addWallDirt(job: FacadeJob) {
  const { face, traces, bottom, top, party, isStreet, building: { levels } } = job
  if (party || top - bottom < 3) return
  const soiling = job.soiling * (isStreet ? byStreet : 1)
  const seed = spotSeed(face.point(0, top, 0))
  for (const [i, { y, height }] of findEdges(job).entries()) traces.addMark({ a: face.point(0, y, 0), b: face.point(face.length, y, 0), height, kind: 'fringe', chance: scatter(seed, i), tint: markTints.soot, strength: 0.75 * soiling, path: 0.3 })
  for (let u = 0, i = 0; u + 1 < face.length; u += stretch, i++) {
    const own = scatter(seed, 40 + i)
    const room = Math.min(stretch, face.length - u)
    if (scatter(own, 1) < 0.3 * soiling) {
      const [at, half] = [u + room * scatter(own, 2), 0.4 + 0.5 * scatter(own, 3)]
      traces.addMark({ a: face.point(at - half, top - 0.1, 0), b: face.point(at + half, top - 0.1, 0), height: 1.5 + 3 * scatter(own, 4) ** 2, kind: 'curtain', chance: scatter(own, 5), tint: markTints.run, strength: 0.35 + 0.4 * scatter(own, 6), path: 0.7 })
    }
    if (levels > 2 && scatter(own, 7) < 0.6 * soiling) {
      const [at, half, y] = [u + room * scatter(own, 8), 1.6 + 2.2 * scatter(own, 9), bottom + (top - bottom) * (0.25 + 0.75 * scatter(own, 10))]
      traces.addMark({ a: face.point(at - half, y, 0), b: face.point(at + half, y, 0), height: 2 + 3 * scatter(own, 11), kind: 'cloud', chance: scatter(own, 12), tint: markTints.soot, strength: 0.22 + 0.25 * scatter(own, 13) })
    }
    if (scatter(own, 14) < 0.22) {
      const [at, half, y] = [u + room * scatter(own, 15), 0.35 + 0.75 * scatter(own, 16) ** 2, bottom + 0.6 + 1.2 * scatter(own, 17)]
      traces.addMark({ a: face.point(at - half, y, 0), b: face.point(at + half, y, 0), height: 0.4 + 0.9 * scatter(own, 18), kind: 'patch', chance: scatter(own, 19), tint: scatter(own, 20) < 0.6 ? markTints.pale : markTints.deep, strength: 0.45 + 0.55 * scatter(own, 21) })
    }
    if (scatter(own, 22) < 0.2 * soiling) {
      const [at, y] = [u + room * scatter(own, 23), bottom + (top - bottom) * (0.2 + 0.7 * scatter(own, 24))]
      traces.addMark({ a: face.point(at - 0.5, y, 0), b: face.point(at + 0.5, y, 0), height: 1.4 + 1.2 * scatter(own, 25), kind: 'crack', chance: scatter(own, 26), tint: markTints.crack, strength: 0.6 })
    }
  }
}

/** Lower edges of what stands out all along the wall, as add-bands builds it */
function findEdges({ building: { design, style: kind, levels }, style: { floor }, bottom, top }: FacadeJob) {
  const eaves = { y: top - 0.1, height: 1.1 }
  if (design.belts) return [eaves, ...design.belts.map(({ level, height }) => ({ y: bottom + level * floor - height / 2, height: 0.6 }))]
  if (kind !== 'stalinist' || design.cornice || levels < 3) return [eaves]
  return [{ y: top - 0.75, height: 1.1 }, { y: bottom + floor * 2 - 0.15, height: 0.6 }]
}
