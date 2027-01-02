import type { Color } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'

const [radius, out] = [0.065, 0.17]

/** Round steel pipe with a funnel under the eaves, clamps and a bent end that throws the water onto the pavement */
export function addDownpipe({ builder, face, u, bottom, top, colour }: { builder: MeshBuilder; face: Face; u: number; bottom: number; top: number; colour: Color }) {
  if (top - bottom < 2) return
  builder.tube({ path: [[top, 0.17], [top - 0.22, 0.17], [top - 0.4, 0.12]].map(([y, r]) => face.point(u, y, out + r - 0.12)), radii: [0.19, 0.18, radius], sides: 8, colour })
  builder.tube({ path: [[top - 0.4, out], [bottom + 0.22, out], [bottom, out + 0.2]].map(([y, d]) => face.point(u, y, d)), radii: [radius, radius, radius], sides: 7, colour })
  for (let y = bottom + 1.6; y < top - 0.8; y += 2.6) face.box({ builder, min: [u - 0.085, y, 0], max: [u + 0.085, y + 0.05, out + 0.08], colour })
}
