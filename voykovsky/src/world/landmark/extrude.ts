import { ShapeUtils, Vector2, type Color, type Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'

type ToPoint = (a: number, b: number, h: number) => Vector3
/** Parts thinner than this are left out from afar */
const smallSize = 0.12

/** Body between two copies of a flat outline [a, b] with holes; a, b and the direction from from to to follow the right hand. front leaves out the back and the outer sides, isFlipped turns the front round */
export function extrude({ builder, colour, outline, holes = [], from, to, toPoint, parts, isFlipped = false }: { builder: MeshBuilder; colour: Color; outline: number[][]; holes?: number[][][]; from: number; to: number; toPoint: ToPoint; parts: 'front' | 'all'; isFlipped?: boolean }) {
  const outer = turn({ points: outline, isLeft: true })
  const inner = holes.map((points) => turn({ points, isLeft: false }))
  const { isSmall: wasSmall } = builder
  const [width, height] = [0, 1].map((axis) => Math.max(...outer.map((p) => p[axis])) - Math.min(...outer.map((p) => p[axis])))
  builder.isSmall ||= Math.min(width, height) < smallSize
  const flat = [...outer, ...inner.flat()]
  for (const [i, j, k] of ShapeUtils.triangulateShape(outer.map(toVector), inner.map((hole) => hole.map(toVector)))) {
    const sorted = sortLeft([flat[i], flat[j], flat[k]])
    const [a, b, c] = isFlipped ? sorted.toReversed() : sorted
    builder.triangle(toPoint(a[0], a[1], to), toPoint(b[0], b[1], to), toPoint(c[0], c[1], to), colour, [...a, ...b, ...c])
    if (parts === 'all') builder.triangle(toPoint(c[0], c[1], from), toPoint(b[0], b[1], from), toPoint(a[0], a[1], from), colour, [...c, ...b, ...a])
  }
  builder.isSmall = wasSmall || Math.abs(to - from) < smallSize
  for (const points of parts === 'all' ? [outer, ...inner] : inner) addSides({ builder, colour, points, from, to, toPoint })
  builder.isSmall = wasSmall
}

function addSides({ builder, colour, points, from, to, toPoint }: { builder: MeshBuilder; colour: Color; points: number[][]; from: number; to: number; toPoint: ToPoint }) {
  let run = 0
  points.forEach((a, i) => {
    const b = points[(i + 1) % points.length]
    const next = run + Math.hypot(b[0] - a[0], b[1] - a[1])
    builder.quad(toPoint(a[0], a[1], from), toPoint(b[0], b[1], from), toPoint(b[0], b[1], to), toPoint(a[0], a[1], to), [run, from, next, to], colour)
    run = next
  })
}

function toVector([a, b]: number[]) {
  return new Vector2(a, b)
}

/** Points in the order that has the inside on the left, or on the right */
function turn({ points, isLeft }: { points: number[][]; isLeft: boolean }) {
  return ShapeUtils.area(points.map(toVector)) > 0 === isLeft ? points : points.toReversed()
}

function sortLeft([a, b, c]: number[][]) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 ? [a, b, c] : [a, c, b]
}
