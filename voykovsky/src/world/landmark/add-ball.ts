import type { BallPiece } from './landmark'
import type { LandmarkJob } from './landmark-job'
import { pickPaint } from './pick-paint'

const [rows, sides] = [5, 8]
const smallSize = 0.25

/** Rounded lump; several of them make the simple shape of a carving */
export function addBall({ job, piece: { at: [u, y, d], size: [across, up, out], finish } }: { job: LandmarkJob; piece: BallPiece }) {
  const { builder, colour } = pickPaint(job, finish)
  const points = Array.from({ length: rows + 1 }, (_, i) => {
    const lift = (i / rows - 0.5) * Math.PI
    // the poles keep a tiny ring, as a point has no direction
    const width = Math.max(Math.cos(lift), 0.02)
    return Array.from({ length: sides }, (_, k) => {
      const angle = (k / sides) * Math.PI * 2
      return job.face.point(u + Math.sin(angle) * width * across, y + Math.sin(lift) * up, d + Math.cos(angle) * width * out)
    })
  })
  const { isSmall: wasSmall } = builder
  builder.isSmall ||= Math.max(across, up) * 2 < smallSize
  builder.grid({ points, colour, isClosed: true })
  builder.isSmall = wasSmall
}
