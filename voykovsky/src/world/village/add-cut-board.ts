import type { Color } from 'three/webgpu'
import type { Face } from '../../geometry/face'
import type { MeshBuilder } from '../../geometry/mesh-builder'

/** Flat board of any outline on a wall, given counter-clockwise as metres along the wall and world height; every point must be seen from the middle one */
export function addCutBoard({ builder, face, middle: [mu, my], outline, front, back = 0, colour }: { builder: MeshBuilder; face: Face; middle: number[]; outline: number[][]; front: number; back?: number; colour: Color }) {
  outline.forEach(([u, y], i) => {
    const [v, h] = outline[(i + 1) % outline.length]
    builder.triangle(face.point(mu, my, front), face.point(u, y, front), face.point(v, h, front), colour, [mu, my, u, y, v, h])
    builder.quad(face.point(u, y, front), face.point(u, y, back), face.point(v, h, back), face.point(v, h, front), [0, 0, front - back, Math.hypot(v - u, h - y)], colour)
  })
}
