import type { Color, Vector2 } from 'three/webgpu'
import type { Plane } from './plane'
import type { FontName } from './sign-data'
import type { SignKit } from './sign-kit'

/** Distance of the sharp print from the coarse one behind it */
const lift = 0.002

export interface TextJob {
  kit: SignKit
  plane: Plane
  text: string
  font: FontName
  /** Left end of the line, foot of its letters and font size in metres */
  x: number
  y: number
  size: number
  /** Distance of the back of the letters from the middle of the board */
  d: number
  colour: Color
  glow: number
  /** Raised letters: their thickness and the colour of their edges */
  raised?: { deep: number; side: Color }
  isRim?: boolean
}

/** One run of text: a coarse picture for any distance and exact letters for close up, which stand out when raised */
export function addText(job: TextJob) {
  const { kit, plane, text, font, x, y, size, d, colour, glow, isRim } = job
  const { uv, box } = kit.atlas.find({ text, font, metres: size, isRim })
  kit.flat.quad({ corners: plane.corners([x + box[0] * size, y + box[1] * size, x + box[2] * size, y + box[3] * size], d), uv, colour, glow })
  const { pieces } = kit.glyphs.lay({ text, font, isRim })
  const print = kit.print.at(plane.origin)
  for (const { piece, x: along } of pieces) {
    const left = x + along * size
    if (!job.raised) {
      print.patch({ points: piece.loops.flat().map((at) => plane.point(left + at.x * size, y + at.y * size, d + lift)), faces: piece.faces, uv: kit.atlas.solid, colour, glow })
      continue
    }
    for (const triangle of piece.triangles) kit.letters.triangle(place({ plane, points: triangle, left, y, size, d: d + job.raised.deep }), { colour, glow, surface: 'smooth' })
    for (const loop of piece.loops) addEdge({ job, loop, left, raised: job.raised })
  }
}

function place({ plane, points: [a, b, c], left, y, size, d }: { plane: Plane; points: Vector2[]; left: number; y: number; size: number; d: number }): [ReturnType<Plane['point']>, ReturnType<Plane['point']>, ReturnType<Plane['point']>] {
  return [plane.point(left + a.x * size, y + a.y * size, d), plane.point(left + b.x * size, y + b.y * size, d), plane.point(left + c.x * size, y + c.y * size, d)]
}

/** Side of one outline from the back of the letter to its front; outlines have the letter on their left */
function addEdge({ job: { kit, plane, y, size, d }, loop, left, raised: { deep, side } }: { job: TextJob; loop: Vector2[]; left: number; raised: { deep: number; side: Color } }) {
  loop.forEach((a, i) => {
    const b = loop[(i + 1) % loop.length]
    const [ax, ay, bx, by] = [left + a.x * size, y + a.y * size, left + b.x * size, y + b.y * size]
    kit.letters.quad([plane.point(ax, ay, d), plane.point(bx, by, d), plane.point(bx, by, d + deep), plane.point(ax, ay, d + deep)], { colour: side })
  })
}
