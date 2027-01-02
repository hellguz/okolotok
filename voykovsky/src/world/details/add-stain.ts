import type { FacadeJob } from '../facade-job'
import type { StainDetail } from './wall-detail'

/** Dirt that a photo shows where no rule would put it */
export function addStain({ job: { face, traces }, item: { line, up, down, side, strength, damp, ends } }: { job: FacadeJob; item: StainDetail }) {
  const [a, b] = line.map(([u, y, d]) => face.point(u, y, d))
  traces.addStain({ a, b, up, down, side, strength, damp, ends })
}
