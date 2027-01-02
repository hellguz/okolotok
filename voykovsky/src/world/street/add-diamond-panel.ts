import { Vector3, type Color } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'

const [columns, rows] = [10, 6]
const [foot, half, relief] = [0.12, 0.05, 0.045]
const [edge, height] = [0.13, 2.45]

/** Soviet fence panel ПО-2: a flat rim around raised diamonds on both sides, standing in cup-shaped feet */
export function addDiamondPanel({ builder, from, to, colour }: { builder: MeshBuilder; from: Vector3; to: Vector3; colour: Color }) {
  const along = to.clone().sub(from).setY(0)
  const length = along.length()
  const right = along.normalize()
  const out = new Vector3(-right.z, 0, right.x)
  // panels stand level, each at its own height
  const origin = from.clone().setY(Math.min(from.y, to.y))
  const seed = Math.abs(Math.sin(from.x * 3.1 + from.z * 7.7)) % 1
  const tone = colour.clone().multiplyScalar(0.9 + seed * 0.16)
  builder.box({ origin, right, out, min: [0.02, foot - 0.3, -half], max: [length - 0.02, height, half], colour: tone, hasBack: true })
  builder.box({ origin, right, out, min: [-0.32, -0.3, -0.34], max: [0.32, 0.22, 0.34], colour: tone, hasBack: true })
  const [wide, tall] = [(length - edge * 2) / columns, (height - foot - edge * 2) / rows]
  const [w, h] = [wide * 0.47, tall * 0.47]
  builder.isFine = true
  for (const turn of [1, -1]) {
    for (let i = 0; i <= columns * 2; i++) for (let k = i % 2; k <= rows * 2; k += 2) {
      const [u, y] = [edge + (i * wide) / 2, foot + edge + (k * tall) / 2]
      if (u - w < edge - 0.02 || u + w > length - edge + 0.02 || y - h < foot + edge - 0.02 || y + h > height - edge + 0.02) continue
      const place = ([a, b, d]: number[]) => origin.clone().addScaledVector(right, a).addScaledVector(out, d * turn).setY(origin.y + b)
      const tip = place([u, y, half + relief])
      const rim = [[u - w, y], [u, y - h], [u + w, y], [u, y + h]]
      rim.forEach(([a, b], n) => {
        const [c, d] = rim[(n + 1) % 4]
        const [p, q] = [place([a, b, half + 0.001]), place([c, d, half + 0.001])]
        if (turn > 0) builder.triangle(p, q, tip, tone, [a, b, c, d, u, y])
        else builder.triangle(q, p, tip, tone, [c, d, a, b, u, y])
      })
    }
  }
  builder.isFine = false
}
