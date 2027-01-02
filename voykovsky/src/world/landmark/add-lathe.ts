import type { TurnedPiece } from './landmark'
import type { LandmarkJob } from './landmark-job'
import { pickPaint } from './pick-paint'

/** Bodies with fewer sides than this keep their edges */
const roundFrom = 9
/** Bends of the outline sharper than this stay sharp */
const sharpest = 0.6
const smallSize = 0.12

/** Turned body: column, urn, baluster or, with four sides, a pyramid or a pedestal */
export function addLathe({ job, piece: { at: [u, y, d], shape, sides, turn = 0, flat = 1, finish } }: { job: LandmarkJob; piece: TurnedPiece }) {
  const { builder, colour } = pickPaint(job, finish)
  const rings = shape.map(([radius, height]) => Array.from({ length: sides }, (_, k) => {
    const angle = (k / sides) * Math.PI * 2 + (turn * Math.PI) / 180
    return job.face.point(u + Math.sin(angle) * radius, y + height, d + Math.cos(angle) * radius * flat)
  }))
  const { isSmall: wasSmall } = builder
  builder.isSmall ||= Math.max(...shape.map(([radius]) => radius)) * 2 < smallSize
  if (sides >= roundFrom) for (const [from, to] of findSmoothRuns(shape)) builder.grid({ points: rings.slice(from, to + 1), colour, isClosed: true })
  else for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) {
    const next = (k + 1) % sides
    const width = rings[i][k].distanceTo(rings[i][next])
    builder.quad(rings[i - 1][k], rings[i - 1][next], rings[i][next], rings[i][k], [0, shape[i - 1][1], width, shape[i][1]], colour)
  }
  builder.isSmall = wasSmall
}

/** First and last ring of every part without a sharp bend */
function findSmoothRuns(shape: number[][]) {
  const angles = shape.slice(1).map(([radius, height], i) => Math.atan2(height - shape[i][1], radius - shape[i][0]))
  const breaks = angles.flatMap((angle, i) => (i > 0 && Math.abs(angle - angles[i - 1]) > sharpest ? [i] : []))
  const ends = [0, ...breaks, shape.length - 1]
  return ends.slice(1).map((to, i) => [ends[i], to])
}
