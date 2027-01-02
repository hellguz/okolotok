import { Vector3, type Color } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'

export interface Ovals { gap: number; width: number; from: number; to: number; half: number; colour: Color }

const corners = 10

/** Upright flat ovals in a row between two posts, as in cast-iron bridge railings */
export function addOvals({ builder, from, to, ovals: { gap, width, from: low, to: high, half, colour } }: { builder: MeshBuilder; from: Vector3; to: Vector3; ovals: Ovals }) {
  const count = Math.max(Math.round(from.distanceTo(to) / gap), 1)
  const along = new Vector3().subVectors(to, from).setY(0).normalize()
  for (let i = 0; i < count; i++) {
    const middle = from.clone().lerp(to, (i + 0.5) / count)
    const path = Array.from({ length: corners + 1 }, (_, k) => {
      const angle = (k / corners) * Math.PI * 2
      return middle.clone().addScaledVector(along, (Math.sin(angle) * width) / 2).setY(middle.y + (low + high) / 2 + (Math.cos(angle) * (high - low)) / 2)
    })
    builder.tube({ path, radii: path.map(() => half), sides: 3, colour })
  }
}
