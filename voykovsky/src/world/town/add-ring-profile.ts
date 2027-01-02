import { Vector3, type Color } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import type { Point2 } from '../area'

/** Moulding around an outline, mitred where two edges with it meet; profile runs from below to above and holds [metres outwards, world height], isOn tells which edges have it */
export function addRingProfile({ builder, points, isOn, profile, colour }: { builder: MeshBuilder; points: Point2[]; isOn: boolean[]; profile: number[][]; colour: Color }) {
  const count = points.length
  points.forEach((a, i) => {
    if (!isOn[i]) return
    const next = (i + 1) % count
    const [before, after] = [(i + count - 1) % count, next]
    const b = points[next]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (length < 0.02) return
    const out = findOut(points, i)
    const [atA, atB] = [isOn[before] ? mitre(findOut(points, before), out) : out, isOn[after] ? mitre(out, findOut(points, after)) : out]
    const [left, right] = [profile.map(([d, y]) => new Vector3(b[0] + atB[0] * d, y, b[1] + atB[1] * d)), profile.map(([d, y]) => new Vector3(a[0] + atA[0] * d, y, a[1] + atA[1] * d))]
    let run = 0
    for (let k = 1; k < profile.length; k++) {
      const up = run + Math.hypot(profile[k][0] - profile[k - 1][0], profile[k][1] - profile[k - 1][1])
      builder.quad(left[k - 1], right[k - 1], right[k], left[k], [0, run, length, up], colour)
      run = up
    }
    if (!isOn[before]) addCap({ builder, corner: a, line: right, colour })
    if (!isOn[after]) addCap({ builder, corner: b, line: left, colour })
  })
}

/** Closes the end of a moulding for eyes on either side */
function addCap({ builder, corner: [x, z], line, colour }: { builder: MeshBuilder; corner: Point2; line: Vector3[]; colour: Color }) {
  const foot = new Vector3(x, line[line.length - 1].y, z)
  for (let k = 1; k < line.length; k++) {
    builder.triangle(foot, line[k - 1], line[k], colour)
    builder.triangle(foot, line[k], line[k - 1], colour)
  }
}

function findOut(points: Point2[], i: number): Point2 {
  const [a, b] = [points[i], points[(i + 1) % points.length]]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
  return [(b[1] - a[1]) / length, (a[0] - b[0]) / length]
}

function mitre([ax, az]: Point2, [bx, bz]: Point2): Point2 {
  const share = 1 / Math.max(1 + ax * bx + az * bz, 0.5)
  return [(ax + bx) * share, (az + bz) * share]
}
