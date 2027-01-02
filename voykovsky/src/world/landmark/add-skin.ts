import { MathUtils } from 'three/webgpu'
import type { LandmarkJob } from './landmark-job'
import type { SkinPiece } from './landmark'
import { pickPaint } from './pick-paint'

/** Surface through rows of spots: smoothly shaded for a heap or a tyre, in flat facets for broken stone */
export function addSkin({ job, piece: { rows, isClosed = false, isFaceted = false, turn, finish } }: { job: LandmarkJob; piece: SkinPiece }) {
  const { builder, colour } = pickPaint(job, finish)
  const points = rows.map((row) => row.map(([u, y, d]) => job.face.point(u, y, d)))
  if (!isFaceted) return builder.grid({ points, colour, isClosed, turn: turn === undefined ? undefined : turn * MathUtils.DEG2RAD })
  for (let i = 1; i < points.length; i++) {
    const [low, high] = [points[i - 1], points[i]]
    const count = isClosed ? low.length : low.length - 1
    for (let k = 0; k < count; k++) {
      const next = (k + 1) % low.length
      builder.grid({ points: [[low[k], low[next]], [high[k], high[next]]], colour })
    }
  }
}
