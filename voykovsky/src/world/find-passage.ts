import type { FacadeJob } from './facade-job'

/** The way through the building that touches a bay */
export function findPassage({ job, u, width }: { job: FacadeJob; u: number; width: number }) {
  return job.openings.find(({ u0, u1 }) => u0 < u + width - 0.01 && u1 > u + 0.01)
}
