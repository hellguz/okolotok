import type { RailingPiece } from './landmark'
import type { LandmarkJob } from './landmark-job'
import { pickPaint } from './pick-paint'

/** Ironwork that repeats a drawing between two points; the drawing may be slanted along a ramp */
export function addRailing({ job, piece: { from, to, height, count, pattern, finish } }: { job: LandmarkJob; piece: RailingPiece }) {
  const strokes = job.landmark.patterns[pattern]
  if (!strokes) throw new Error(`${job.landmark.id} has no pattern ${pattern}`)
  const { builder, colour } = pickPaint(job, finish)
  for (let i = 0; i < count; i++) for (const { path, radius } of strokes) {
    const points = path.map(([across, up]) => {
      const share = (i + across) / count
      const [u, y, d] = [0, 1, 2].map((axis) => from[axis] + (to[axis] - from[axis]) * share)
      return job.face.point(u, y + up * height, d)
    })
    builder.tube({ path: points, radii: points.map(() => radius), sides: 4, colour })
  }
}
