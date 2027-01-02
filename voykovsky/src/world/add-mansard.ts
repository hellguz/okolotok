import { Vector3, type Color } from 'three/webgpu'
import type { Layers } from './facade-job'
import type { Point2 } from './area'
import type { MeshBuilder } from '../geometry/mesh-builder'

/** Steep roof skin around a low building: it overhangs the wall at its foot and stands back at its upper edge */
export function addMansard({ layers, points, low, high, out, back, colour }: { layers: Layers; points: Point2[]; low: number; high: number; out: number; back: number; colour: Color }) {
  const [foot, crown, wall] = [offset({ points, by: out }), offset({ points, by: -back }), points]
  const soffit = colour.clone().multiplyScalar(0.6)
  points.forEach((_, i) => {
    const k = (i + 1) % points.length
    const length = Math.hypot(points[k][0] - points[i][0], points[k][1] - points[i][1])
    const slope = Math.hypot(high - low, out + back)
    addQuad({ builder: layers.roof, from: [foot[k], low], to: [foot[i], low], upper: [crown[i], crown[k]], height: high, uv: [0, 0, length, slope], colour })
    addQuad({ builder: layers.roof, from: [foot[k], low - 0.14], to: [foot[i], low - 0.14], upper: [foot[i], foot[k]], height: low, uv: [0, 0, length, 0.14], colour: soffit })
    addQuad({ builder: layers.plaster, from: [wall[k], low - 0.12], to: [wall[i], low - 0.12], upper: [foot[i], foot[k]], height: low - 0.14, uv: [0, 0, length, out], colour: soffit })
    // inner side of the raised edge
    addQuad({ builder: layers.roof, from: [crown[i], low], to: [crown[k], low], upper: [crown[k], crown[i]], height: high, uv: [0, 0, length, high - low], colour: soffit })
  })
}

/** Seen from outside: from is the lower left corner, to the lower right one, upper holds the right and the left one above them */
function addQuad({ builder, from: [a, y0], to: [b, y1], upper: [c, d], height, uv, colour }: { builder: MeshBuilder; from: [Point2, number]; to: [Point2, number]; upper: [Point2, Point2]; height: number; uv: number[]; colour: Color }) {
  builder.quad(new Vector3(a[0], y0, a[1]), new Vector3(b[0], y1, b[1]), new Vector3(c[0], height, c[1]), new Vector3(d[0], height, d[1]), uv, colour)
}

/** Outline moved outwards with mitred corners */
function offset({ points, by }: { points: Point2[]; by: number }) {
  return points.map((p, i): Point2 => {
    const [before, after] = [points[(i + points.length - 1) % points.length], points[(i + 1) % points.length]]
    const [n, m] = [outwards(before, p), outwards(p, after)]
    const share = by / Math.max(1 + n[0] * m[0] + n[1] * m[1], 0.4)
    return [p[0] + (n[0] + m[0]) * share, p[1] + (n[1] + m[1]) * share]
  })
}

/** Same side as Face.out of a wall that runs from the second point to the first */
function outwards(a: Point2, b: Point2): Point2 {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  return [(b[1] - a[1]) / length, -(b[0] - a[0]) / length]
}
