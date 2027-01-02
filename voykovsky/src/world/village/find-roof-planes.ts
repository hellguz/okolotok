import type { Vector3 } from 'three/webgpu'
import type { HousePart } from './plan-village-house'

/** Slope of a roof: its corners from the lower left one on, seen from outside, and its two sizes in metres; three corners make a hip */
export interface RoofPlane { corners: Vector3[]; length: number; rise: number }

/** Slopes with their overhang; the eaves hang lower by what they stand out */
export function findRoofPlanes({ part, eavesOut, gableOut }: { part: HousePart; eavesOut: number; gableOut: number }): RoofPlane[] {
  const { faces, eavesFace, profile, eaves, form } = part
  const face = faces[eavesFace]
  const width = faces[(eavesFace + 1) % 4].length
  if (form === 'hip') return findHip({ part, out: eavesOut })
  const steps = profile.map(([share, height]) => ({ d: -share * width, y: eaves + height }))
  const last = steps.length - 1
  const first = extend({ from: steps[1], to: steps[0], by: eavesOut })
  const line = [first, ...steps.slice(1, last), extend({ from: steps[last - 1], to: steps[last], by: form === 'lean' ? 0.05 : eavesOut })]
  const [u0, u1] = [-gableOut, face.length + gableOut]
  return line.slice(1).map((to, i) => {
    const from = line[i]
    const rise = Math.hypot(to.d - from.d, to.y - from.y)
    const isBack = to.y < from.y
    const [low, high, a, b] = isBack ? [to, from, u1, u0] : [from, to, u0, u1]
    return { corners: [face.point(a, low.y, low.d), face.point(b, low.y, low.d), face.point(b, high.y, high.d), face.point(a, high.y, high.d)], length: u1 - u0, rise }
  })
}

function extend({ from, to, by }: { from: { d: number; y: number }; to: { d: number; y: number }; by: number }) {
  const across = Math.abs(to.d - from.d)
  return { d: to.d + ((to.d - from.d) / across) * by, y: to.y + ((to.y - from.y) / across) * by }
}

function findHip({ part: { faces, eavesFace, profile, eaves }, out }: { part: HousePart; out: number }): RoofPlane[] {
  const face = faces[eavesFace]
  const depth = faces[(eavesFace + 1) % 4].length
  const pitch = profile[1][1] / (depth / 2)
  const [low, high] = [eaves - pitch * out, eaves + profile[1][1]]
  const [a, b, c, d] = [face.point(-out, low, out), face.point(face.length + out, low, out), face.point(face.length + out, low, -depth - out), face.point(-out, low, -depth - out)]
  const [p, q] = [face.point(depth / 2, high, -depth / 2), face.point(face.length - depth / 2, high, -depth / 2)]
  const rise = Math.hypot(depth / 2 + out, high - low)
  const [long, short] = [face.length + out * 2, depth + out * 2]
  return [{ corners: [a, b, q, p], length: long, rise }, { corners: [b, c, q], length: short, rise }, { corners: [c, d, p, q], length: long, rise }, { corners: [d, a, p], length: short, rise }]
}
