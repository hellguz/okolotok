import type { Color } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'

const segments = 5

/** Fills both corners above a half-round (or, upside down, below a round) opening; y1 is the crown of the arch and flip is -1 for the lower half */
export function addArchCorners({ builder, face, u0, u1, y1, d, colour, flip = 1, isBack = false }: { builder: MeshBuilder; face: Face; u0: number; u1: number; y1: number; d: number; colour: Color; flip?: 1 | -1; isBack?: boolean }) {
  const half = (u1 - u0) / 2
  const middle = (u0 + u1) / 2
  for (const side of [-1, 1]) {
    const corner = [middle + side * half, y1]
    for (let i = 0; i < segments; i++) {
      const [a, b] = [i, i + 1].map((k) => (k / segments) * Math.PI * 0.5)
      const [from, to] = [a, b].map((t) => [middle + side * half * Math.cos(t), y1 - flip * half * (1 - Math.sin(t))])
      const turned = (side > 0) === (flip > 0) !== isBack
      const spots = turned ? [corner, to, from] : [corner, from, to]
      const [p, q, r] = spots.map(([u, y]) => face.point(u, y, d))
      builder.triangle(p, q, r, colour, spots.flat())
    }
  }
}
