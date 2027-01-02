import { Color } from 'three/webgpu'
import type { Point2 } from '../area'
import type { FacadeJob } from '../facade-job'
import type { ArchMouldingDetail } from './wall-detail'

/** Pieces of the round part */
const segments = 14

/** Stepped stone frame of a tall gate: straight legs up to the spring line and a round head, every step deeper than the one before */
export function addArchMoulding({ job: { face, layers }, item: { at, y: [low, high], opening, spring, crown, steps, d, recess = 0, colour, layer = 'plaster' } }: { job: FacadeJob; item: ArchMouldingDetail }) {
  const paint = new Color(colour)
  const builder = layers[layer]
  const contours = Array.from({ length: steps + 1 }, (_, i) => {
    const share = i / steps
    return traceArch({ from: mix(at[0], opening[0], share), to: mix(at[1], opening[1], share), low, spring, top: mix(high, crown, share) })
  })
  const depths = contours.map((_, i) => d - ((d + recess) * i) / steps)
  const outside = contours[0]
  for (let k = 0; k <= segments + 1; k++) {
    const [[u, y], [v, z]] = [outside[k], outside[k + 1]]
    builder.quad(face.point(u, y, d), face.point(u, y, 0), face.point(v, z, 0), face.point(v, z, d), [0, k * 0.4, d, k * 0.4 + 0.4], paint)
    for (let i = 0; i < steps; i++) {
      const [[a, p], [b, q]] = [contours[i][k], contours[i][k + 1]]
      const [[e, r], [f, s]] = [contours[i + 1][k], contours[i + 1][k + 1]]
      const [front, back] = [depths[i], depths[i + 1]]
      builder.quad(face.point(e, r, front), face.point(a, p, front), face.point(b, q, front), face.point(f, s, front), [e, r, a, s], paint)
      builder.quad(face.point(e, r, back), face.point(e, r, front), face.point(f, s, front), face.point(f, s, back), [0, k * 0.4, front - back, k * 0.4 + 0.4], paint)
    }
  }
}

/** Points from the right foot over the head to the left foot */
function traceArch({ from, to, low, spring, top }: { from: number; to: number; low: number; spring: number; top: number }): Point2[] {
  const [middle, half] = [(from + to) / 2, (to - from) / 2]
  const head = Array.from({ length: segments + 1 }, (_, k): Point2 => {
    const angle = (Math.PI * k) / segments
    return [middle + half * Math.cos(angle), spring + (top - spring) * Math.sin(angle)]
  })
  return [[to, low], ...head, [from, low]]
}

function mix(a: number, b: number, share: number) {
  return a + (b - a) * share
}
