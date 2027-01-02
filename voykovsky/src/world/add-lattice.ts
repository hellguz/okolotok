import type { Color } from 'three/webgpu'
import type { FacadeJob } from './facade-job'

const [bar, pitch] = [0.009, 0.2]
/** How far a bellied grille swells at each of these shares of its height */
const belly = [[0, 0.06], [0.1, 0.22], [0.22, 0.29], [0.36, 0.22], [0.5, 0.1], [0.6, 0.06], [1, 0.06]]

/** Window grille: crossed diagonals in a frame, plain upright bars, or bars that swell out over the sill */
export function addLattice({ job, rect: [u0, u1, y0, y1], kind, colour }: { job: FacadeJob; rect: number[]; kind: 'diamond' | 'belly' | 'bars'; colour: Color }) {
  const { layers: { metal: builder }, face } = job
  const [width, height] = [u1 - u0, y1 - y0]
  for (const [from, to] of [[u0 - 0.02, u0 + 0.02], [u1 - 0.02, u1 + 0.02]]) if (kind === 'diamond') face.box({ builder, min: [from, y0, 0.03], max: [to, y1, 0.07], colour })
  for (const y of [y0 + 0.02, y1 - 0.02]) face.box({ builder, min: [u0, y - 0.018, 0], max: [u1, y + 0.018, 0.07], colour })
  if (kind === 'belly') {
    const count = Math.max(Math.round(width / 0.13), 3)
    const radii = belly.map(() => bar)
    for (let i = 0; i <= count; i++) builder.tube({ path: belly.map(([share, d]) => face.point(u0 + (width * i) / count, y0 + height * share, d)), radii, sides: 3, colour })
    for (const [share, d] of [belly[2], belly[4]]) builder.tube({ path: [face.point(u0, y0 + height * share, d), face.point(u1, y0 + height * share, d)], radii: [bar, bar], sides: 3, colour })
    return
  }
  if (kind === 'bars') {
    const count = Math.max(Math.round(width / 0.14), 3)
    for (let i = 0; i <= count; i++) builder.tube({ path: [face.point(u0 + (width * i) / count, y0, 0.04), face.point(u0 + (width * i) / count, y1, 0.04)], radii: [bar, bar], sides: 3, colour })
    return
  }
  // diagonals of both directions, clipped to the frame
  const slope = 1.35
  for (let start = -height / slope; start < width; start += pitch) {
    const [a, b] = [Math.max(start, 0), Math.min(start + height / slope, width)]
    if (b - a < 0.04) continue
    const [low, high] = [(a - start) * slope, (b - start) * slope]
    builder.tube({ path: [face.point(u0 + a, y0 + low, 0.05), face.point(u0 + b, y0 + high, 0.05)], radii: [bar, bar], sides: 3, colour })
    builder.tube({ path: [face.point(u1 - a, y0 + low, 0.06), face.point(u1 - b, y0 + high, 0.06)], radii: [bar, bar], sides: 3, colour })
  }
}
