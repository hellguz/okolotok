import { Color } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'

const steel = new Color('#4d4b49')
const slat = 0.11

/** Roller shutter in front of an opening with its housing above; closed is the share that is let down */
export function addShutter({ builder, face, rect: [u0, u1, y0, y1], closed, colour = steel }: { builder: MeshBuilder; face: Face; rect: number[]; closed: number; colour?: Color }) {
  face.box({ builder, min: [u0 - 0.04, y1 - 0.24, -0.06], max: [u1 + 0.04, y1 + 0.02, 0.17], colour })
  const low = y1 - 0.24 - (y1 - 0.24 - y0) * closed
  for (let y = low; y < y1 - 0.25; y += slat) builder.quad(face.point(u0, y, -0.01), face.point(u1, y, -0.01), face.point(u1, y + slat, -0.035), face.point(u0, y + slat, -0.035), [0, 0, u1 - u0, slat], colour)
  for (const u of [u0, u1 - 0.05]) face.box({ builder, min: [u, y0, -0.06], max: [u + 0.05, y1 - 0.24, 0.01], colour })
}
