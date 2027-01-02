import type { Color } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'

/** Share of the height below the top and share of the depth, from the front edge down to the wall */
const profile = [[0, 1], [0.16, 1], [0.26, 0.86], [0.42, 0.74], [0.6, 0.46], [0.74, 0.34], [0.86, 0.36], [1, 0.1]]

/** Curved stone console under a balcony, a bay or a cornice; y is its top */
export function addBracket({ builder, face, u, y, size: [width, height, depth], colour }: { builder: MeshBuilder; face: Face; u: number; y: number; size: number[]; colour: Color }) {
  const [u0, u1] = [u - width / 2, u + width / 2]
  for (let i = 1; i < profile.length; i++) {
    const [[y0, d0], [y1, d1]] = [profile[i - 1], profile[i]].map(([drop, out]) => [y - drop * height, out * depth])
    builder.quad(face.point(u0, y1, d1), face.point(u1, y1, d1), face.point(u1, y0, d0), face.point(u0, y0, d0), [0, y1, width, y0], colour)
    builder.quad(face.point(u0, y1, 0), face.point(u0, y1, d1), face.point(u0, y0, d0), face.point(u0, y0, 0), [0, y1, depth, y0], colour)
    builder.quad(face.point(u1, y1, d1), face.point(u1, y1, 0), face.point(u1, y0, 0), face.point(u1, y0, d0), [0, y1, depth, y0], colour)
  }
}
