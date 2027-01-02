import type { Color } from 'three/webgpu'
import type { Face } from '../../geometry/face'
import type { MeshBuilder } from '../../geometry/mesh-builder'

/** Flat strip that stands out from a wall along a path of [u, y] and grows by width to the left of its direction, mitred at the bends */
export function addMoulding({ builder, face, path, width, depth, from = 0, colour }: { builder: MeshBuilder; face: Face; path: number[][]; width: number; depth: number; from?: number; colour: Color }) {
  const outer = path.map((spot, i) => widen({ path, i, spot, width }))
  let run = 0
  for (let i = 1; i < path.length; i++) {
    const [a, b, c, d] = [path[i - 1], path[i], outer[i], outer[i - 1]]
    const next = run + Math.hypot(b[0] - a[0], b[1] - a[1])
    const [near, far] = [depth, from]
    builder.quad(at(face, a, near), at(face, b, near), at(face, c, near), at(face, d, near), [run, 0, next, width], colour)
    builder.quad(at(face, d, near), at(face, c, near), at(face, c, far), at(face, d, far), [run, 0, next, depth], colour)
    builder.quad(at(face, b, near), at(face, a, near), at(face, a, far), at(face, b, far), [run, 0, next, depth], colour)
    run = next
  }
  const [a, d, b, c] = [path[0], outer[0], path[path.length - 1], outer[path.length - 1]]
  builder.quad(at(face, a, from), at(face, a, depth), at(face, d, depth), at(face, d, from), [0, 0, depth, width], colour)
  builder.quad(at(face, c, from), at(face, c, depth), at(face, b, depth), at(face, b, from), [0, 0, depth, width], colour)
}

function at(face: Face, [u, y]: number[], d: number) {
  return face.point(u, y, d)
}

function widen({ path, i, spot: [u, y], width }: { path: number[][]; i: number; spot: number[]; width: number }) {
  const before = leftOf(path[Math.max(i - 1, 0)], path[Math.max(i, 1)])
  const after = leftOf(path[Math.min(i, path.length - 2)], path[Math.min(i + 1, path.length - 1)])
  const share = width / Math.max(1 + before[0] * after[0] + before[1] * after[1], 0.4)
  return [u + (before[0] + after[0]) * share, y + (before[1] + after[1]) * share]
}

function leftOf([a, b]: number[], [c, d]: number[]) {
  const length = Math.hypot(c - a, d - b) || 1
  return [(b - d) / length, (c - a) / length]
}
