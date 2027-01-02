import { addArchCorners } from './add-arch-corners'
import type { FacadeJob, Finish, Opening } from './facade-job'
import { groundAt } from './ground-at'

/** Frame that hides the joint between the wall and the lining of the way through, with a round head where photos show an arch */
export function addPassageFrame({ job, opening: { u0, u1, top, arched }, finish }: { job: FacadeJob; opening: Opening; finish: Finish }) {
  const { layers: { plaster: builder }, face, accent: colour } = job
  const spring = arched ? top - (u1 - u0) / 2 : top + 0.3
  for (const [from, to, u] of [[u0 - 0.28, u0 + 0.04, u0], [u1 - 0.04, u1 + 0.28, u1]]) {
    face.box({ builder, min: [from, groundAt(job, u) - 0.6, -0.3], max: [to, spring, 0.12], colour, hasBack: true })
  }
  if (!arched) return face.box({ builder, min: [u0, top - 0.12, -0.3], max: [u1, top + 0.3, 0.12], colour, hasBack: true })
  addArchCorners({ builder, face, u0, u1, y1: top, d: 0.02, colour: finish.base })
  addArchCorners({ builder, face, u0, u1, y1: top, d: -0.3, colour: finish.base, isBack: true })
  const [half, middle, steps] = [(u1 - u0) / 2, (u0 + u1) / 2, 12]
  const spot = (k: number, radius: number, d: number) => face.point(middle - Math.cos((k / steps) * Math.PI) * radius, spring + Math.sin((k / steps) * Math.PI) * radius, d)
  for (let k = 0; k < steps; k++) {
    builder.quad(spot(k, half, 0.12), spot(k + 1, half, 0.12), spot(k + 1, half + 0.28, 0.12), spot(k, half + 0.28, 0.12), [0, 0, 0.6, 0.3], colour)
    builder.quad(spot(k, half + 0.28, 0.12), spot(k + 1, half + 0.28, 0.12), spot(k + 1, half + 0.28, 0), spot(k, half + 0.28, 0), [0, 0, 0.6, 0.1], colour)
    builder.quad(spot(k, half, -0.3), spot(k + 1, half, -0.3), spot(k + 1, half, 0.12), spot(k, half, 0.12), [0, 0, 0.6, 0.4], colour)
  }
}
