import type { Color } from 'three/webgpu'
import type { Face } from '../../geometry/face'
import type { MeshBuilder } from '../../geometry/mesh-builder'

/** Block with slanted edges that stands out of a wall: rect is its foot, d holds the depth of foot and front, bevel the width of the slant */
export function addRaisedPanel({ builder, face, rect: [u0, u1, y0, y1], d: [back, front], bevel, colour }: { builder: MeshBuilder; face: Face; rect: number[]; d: number[]; bevel: number; colour: Color }) {
  const slant = Math.min(bevel, (u1 - u0) / 3, (y1 - y0) / 3)
  const foot = [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]
  const head = [[u0 + slant, y0 + slant], [u1 - slant, y0 + slant], [u1 - slant, y1 - slant], [u0 + slant, y1 - slant]]
  face.panel({ builder, rect: [head[0][0], head[1][0], head[0][1], head[2][1]], d: front, uv: [head[0][0], head[0][1], head[1][0], head[2][1]], colour })
  for (let i = 0; i < 4; i++) {
    const [a, b, c, e] = [foot[i], foot[(i + 1) % 4], head[(i + 1) % 4], head[i]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    builder.quad(face.point(a[0], a[1], back), face.point(b[0], b[1], back), face.point(c[0], c[1], front), face.point(e[0], e[1], front), [a[0] + a[1], 0, a[0] + a[1] + length, slant], colour)
  }
}
