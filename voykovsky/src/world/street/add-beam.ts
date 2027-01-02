import { Vector3, type Color } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'

const up = new Vector3(0, 1, 0)

/** Bar between two feet at height y; size and height are half its thickness */
export function addBeam({ builder, from, to, y, size, height = size, colour, hasEnds = false }: { builder: MeshBuilder; from: Vector3; to: Vector3; y: number; size: number; height?: number; colour: Color; hasEnds?: boolean }) {
  const along = new Vector3().subVectors(to, from)
  const side = along.clone().cross(up).normalize().multiplyScalar(size)
  const corners = [from, to].map((p) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, v]) => p.clone().addScaledVector(side, s).add(new Vector3(0, y + v * height, 0))))
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4
    builder.quad(corners[0][next], corners[0][k], corners[1][k], corners[1][next], [0, 0, (k % 2 === 0 ? size : height) * 2, along.length()], colour)
  }
  if (!hasEnds) return
  const [[a, b, c, d], [e, f, g, h]] = corners
  builder.quad(a, b, c, d, [0, 0, size * 2, height * 2], colour)
  builder.quad(f, e, h, g, [0, 0, size * 2, height * 2], colour)
}
