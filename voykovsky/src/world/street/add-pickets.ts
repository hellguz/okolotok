import type { Color, Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'

/** Flat pointed boards side by side, not all of them equally high and straight */
export function addPickets({ builder, from, to, gap, width, low, high, offset, colour }: { builder: MeshBuilder; from: Vector3; to: Vector3; gap: number; width: number; low: number; high: number; offset: number; colour: Color }) {
  const along = to.clone().sub(from)
  const count = Math.max(Math.round(along.length() / gap), 1)
  const side = along.clone().setY(0).normalize()
  for (let i = 0; i < count; i++) {
    const seed = Math.abs(Math.sin((from.x + from.z * 3.7 + i) * 12.9898) * 43758.5453) % 1
    const middle = from.clone().lerp(to, (i + 0.5) / count)
    const lean = (seed - 0.5) * 0.035
    const top = high + (seed - 0.5) * 0.05
    const tone = colour.clone().multiplyScalar(0.88 + seed * 0.2)
    for (const turn of [1, -1]) {
      const [a, b, c, d, e] = [[-width / 2, low], [width / 2, low], [width / 2 + lean, top - 0.07], [lean, top], [-width / 2 + lean, top - 0.07]].map(([u, y]) => {
        const point = middle.clone().addScaledVector(side, u * turn)
        return point.set(point.x - side.z * (offset + turn * 0.01), middle.y + y, point.z + side.x * (offset + turn * 0.01))
      })
      const v = i * 0.12
      builder.triangle(a, b, c, tone, [low, v, low, v + width, top, v + width])
      builder.triangle(a, c, e, tone, [low, v, top, v + width, top, v])
      builder.triangle(e, c, d, tone, [top, v, top, v + width, top, v + width / 2])
    }
  }
}
