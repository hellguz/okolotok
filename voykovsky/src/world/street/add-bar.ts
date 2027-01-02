import type { Color } from 'three/webgpu'
import type { Point3, Spot } from './spot'
import type { StreetMaterial } from './street-parts'

interface Bar { spot: Spot; material?: StreetMaterial; from: Point3; to: Point3; /** Any direction that the wide side lies in */ across: Point3; wide: number; thick: number; colour: Color }

/** Straight board or flat iron between two points, in any direction */
export function addBar({ spot, material = 'metal', from, to, across, wide, thick, colour }: Bar) {
  const along = unit(minus(to, from))
  const face = unit(cross(along, across))
  const side = cross(face, along)
  const [halfSide, halfFace] = [scaled(side, wide / 2), scaled(face, thick / 2)]
  const [a, b, c, d] = [plus(minus(from, halfSide), halfFace), plus(minus(to, halfSide), halfFace), plus(plus(to, halfSide), halfFace), plus(plus(from, halfSide), halfFace)]
  const [e, f, g, h] = [minus(minus(from, halfSide), halfFace), minus(minus(to, halfSide), halfFace), minus(plus(to, halfSide), halfFace), minus(plus(from, halfSide), halfFace)]
  for (const corners of [[a, b, c, d], [f, e, h, g], [d, c, g, h], [b, a, e, f], [b, f, g, c], [e, a, d, h]] satisfies [Point3, Point3, Point3, Point3][]) spot.quad({ material, corners, colour })
}

function minus(a: Point3, b: Point3): Point3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

function plus(a: Point3, b: Point3): Point3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]
}

function scaled([x, y, z]: Point3, by: number): Point3 {
  return [x * by, y * by, z * by]
}

function cross(a: Point3, b: Point3): Point3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
}

function unit([x, y, z]: Point3): Point3 {
  const length = Math.hypot(x, y, z)
  if (length === 0) throw new Error('A bar needs a length and a side')
  return [x / length, y / length, z / length]
}
