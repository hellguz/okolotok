import type { Color, Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'

/** Closed sheet between two feet that is seen from both sides; its picture stands upright, or lies when isTurned (level boards set upright) */
export function addUprightSheet({ builder, from, to, low, high, half, colour, isTurned = false }: { builder: MeshBuilder; from: Vector3; to: Vector3; low: number; high: number; half: number; colour: Color; isTurned?: boolean }) {
  const along = to.clone().sub(from)
  const length = along.length()
  const side = along.clone().setY(0).normalize()
  // the picture goes on across the bays of a fence
  const start = from.x * side.x + from.z * side.z
  for (const turn of [1, -1]) {
    const [p, q] = (turn > 0 ? [from, to] : [to, from]).map((point) => point.clone().set(point.x - side.z * half * turn, point.y, point.z + side.x * half * turn))
    const [u0, u1] = turn > 0 ? [start, start + length] : [start + length, start]
    const corners = [[p, low], [q, low], [q, high], [p, high]] satisfies [Vector3, number][]
    const [a, b, c, d] = corners.map(([point, lift]) => point.clone().setY(point.y + lift))
    if (!isTurned) builder.quad(a, b, c, d, [u0, low, u1, high], colour)
    else {
      builder.triangle(a, b, c, colour, [low, u0, low, u1, high, u1])
      builder.triangle(a, c, d, colour, [low, u0, high, u1, high, u0])
    }
  }
}
