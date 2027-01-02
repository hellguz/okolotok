import { Color } from 'three/webgpu'
import type { Face } from '../geometry/face'
import type { MeshBuilder } from '../geometry/mesh-builder'

const shell = new Color('#d5d4ce')
const arm = new Color('#77797a')
const turns = 12
/** Two rings of quads and one of triangles, each seen from both sides */
const cornersPerTurn = 22

/** Dish on a bracket that looks up along the wall; u, y and d are the place of its middle */
export function addSatelliteDish({ builder, face, u, y, d, radius }: { builder: MeshBuilder; face: Face; u: number; y: number; d: number; radius: number }) {
  // rings from the rim to the bottom of the bowl, tilted upwards
  const rim = [1, 0.7, 0.35].map((share) => Array.from({ length: turns }, (_, i) => {
    const angle = (i / turns) * Math.PI * 2
    const [a, b, deep] = [Math.cos(angle) * radius * share, Math.sin(angle) * radius * share, (1 - share * share) * radius * 0.3]
    return face.point(u + a, y + b * 0.88 - deep * 0.47, d - b * 0.47 - deep * 0.88)
  }))
  const middle = face.point(u, y - radius * 0.14, d - radius * 0.27)
  const first = builder.countVertices()
  builder.isSmall = true
  for (let i = 0; i < turns; i++) {
    const next = (i + 1) % turns
    for (const k of [0, 1]) {
      builder.quad(rim[k][i], rim[k][next], rim[k + 1][next], rim[k + 1][i], [0, 0, 0.1, 0.1], shell)
      builder.quad(rim[k][next], rim[k][i], rim[k + 1][i], rim[k + 1][next], [0, 0, 0.1, 0.1], shell)
    }
    builder.triangle(rim[2][i], rim[2][next], middle, shell, [0, 0, 0.1, 0, 0.1, 0.1])
    builder.triangle(rim[2][next], rim[2][i], middle, shell, [0, 0, 0.1, 0, 0.1, 0.1])
  }
  builder.isSmall = false
  // from afar a flat hexagon seen from both sides, over the corners of the rim
  for (const [a, b, c, e] of [[0, 2, 4, 6], [6, 8, 10, 0]]) {
    builder.remoteQuad(first + a * cornersPerTurn, first + b * cornersPerTurn, first + c * cornersPerTurn, first + e * cornersPerTurn)
    builder.remoteQuad(first + e * cornersPerTurn + 5, first + c * cornersPerTurn + 5, first + b * cornersPerTurn + 5, first + a * cornersPerTurn + 5)
  }
  const focus = face.point(u, y + radius * 0.15, d + radius * 0.85)
  builder.tube({ path: [face.point(u, y - radius * 0.86, d + radius * 0.4), focus], radii: [0.012, 0.03], sides: 4, colour: arm })
  builder.tube({ path: [middle, face.point(u, y - radius * 0.4, 0)], radii: [0.022, 0.022], sides: 5, colour: arm })
}
