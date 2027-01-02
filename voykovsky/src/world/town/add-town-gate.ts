import { Color } from 'three/webgpu'
import { addMoulding } from './add-moulding'
import type { TownHole, TownJob } from './town-job'
import { traceHole } from './trace-hole'

const iron = new Color('#2f3130')
const boardWidth = 0.17

/** Two leaves of upright boards in an arched opening with a stone surround, wide enough for a cart */
export function addTownGate({ job, hole, depth }: { job: TownJob; hole: TownHole; depth: number }) {
  const { face, layers, skins, colours: { door, plinth }, town } = job
  const { rect: [u0, u1, y0, y1] } = hole
  const builder = layers[skins.timber]
  const [middle, front] = [(u0 + u1) / 2, -depth + 0.025]
  face.panel({ builder, rect: [u0, u1, y0, y1], d: -depth, uv: [0, 0, u1 - u0, y1 - y0], colour: door.clone().multiplyScalar(0.45) })
  const count = Math.round((u1 - u0) / boardWidth)
  const pitch = (u1 - u0) / count
  for (let i = 0; i < count; i++) {
    const u = u0 + i * pitch
    face.panel({ builder, rect: [u + 0.006, u + pitch - 0.006, y0 + 0.05, y1], d: front, uv: [i * 0.37, 0, i * 0.37 + pitch, y1 - y0], colour: door.clone().multiplyScalar(0.9 + ((i * 7) % 5) * 0.05) })
  }
  for (const y of [y0 + 0.3, y0 + (y1 - y0) * 0.55]) for (const [a, b] of [[u0 + 0.03, middle - 0.03], [middle + 0.03, u1 - 0.03]]) face.box({ builder, min: [a, y, front], max: [b, y + 0.15, front + 0.035], colour: door })
  face.box({ builder, min: [middle - 0.045, y0 + 0.05, front], max: [middle + 0.045, y1, front + 0.05], colour: door })
  face.box({ builder: layers.metal, min: [middle + 0.08, y0 + 1.05, front], max: [middle + 0.12, y0 + 1.25, front + 0.06], colour: iron })
  if (town.style === 'outbuilding') return
  const path = traceHole(hole)
  addMoulding({ builder: layers[skins.plinth], face, path, width: 0.24, depth: 0.05, colour: plinth })
  // guard stones that kept wheels off the corners
  for (const u of [u0 - 0.02, u1 + 0.02]) layers.plinth.tube({ path: [face.point(u, y0 - 0.2, 0.08), face.point(u, y0 + 0.42, 0.05), face.point(u, y0 + 0.55, 0.03)], radii: [0.16, 0.12, 0.03], sides: 8, colour: plinth })
}
