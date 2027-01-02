import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import type { DoorDetail } from './wall-detail'

const black = new Color('#1c1c1e')
/** Usual place behind the wall */
const usualInset = -0.09

/** Flush steel door with a frame, a lever and a lock plate */
export function addMetalDoor({ job: { face, layers: { metal: builder } }, item: { at: [a, b], y: [low, high], handle, colour, d: inset = usualInset } }: { job: FacadeJob; item: DoorDetail }) {
  const paint = new Color(colour)
  const frame = paint.clone().multiplyScalar(0.8)
  face.panel({ builder, rect: [a, b, low, high], d: inset, uv: [0, 0, b - a, high - low], colour: paint })
  for (const [u0, u1, y0, y1] of [[a, a + 0.05, low, high], [b - 0.05, b, low, high], [a, b, high - 0.06, high]]) face.box({ builder, min: [u0, y0, inset], max: [u1, y1, inset + 0.035], colour: frame })
  // the leaf itself stands a little in front of its frame
  face.box({ builder, min: [a + 0.07, low + 0.03, inset], max: [b - 0.07, high - 0.35, inset + 0.02], colour: paint })
  const direction = handle === 'right' ? -1 : 1
  const u = handle === 'right' ? b - 0.13 : a + 0.13
  const y = low + 0.68
  face.box({ builder, min: [u - 0.025, y - 0.16, inset + 0.02], max: [u + 0.025, y + 0.04, inset + 0.035], colour: black })
  builder.tube({ path: [face.point(u, y, inset + 0.03), face.point(u, y, inset + 0.08), face.point(u + direction * 0.15, y, inset + 0.08)], radii: [0.014, 0.014, 0.014], sides: 5, colour: black })
}
