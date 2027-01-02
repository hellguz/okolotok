import type { Color } from 'three/webgpu'
import type { Layer } from '../facade-job'
import type { WallJob } from './village-house'

/** Flat wall around its holes (u0, u1, y0, y1), which must not lie above each other, with sides that reach back to the depth */
export function addOpenWall({ job: { face, layers }, skin, from, to, holes, colour, depth }: { job: WallJob; skin: Layer; from: number; to: number; holes: number[][]; colour: Color; depth: number }) {
  const builder = layers[skin]
  const sorted = holes.toSorted((a, b) => a[0] - b[0])
  const rects: number[][] = []
  let start = 0
  for (const [u0, u1, y0, y1] of sorted) {
    rects.push([start, u0, from, to], [u0, u1, from, y0], [u0, u1, y1, to])
    start = u1
    const back = -depth
    builder.quad(face.point(u0, y0, 0), face.point(u0, y0, back), face.point(u0, y1, back), face.point(u0, y1, 0), [0, y0, depth, y1], colour)
    builder.quad(face.point(u1, y0, back), face.point(u1, y0, 0), face.point(u1, y1, 0), face.point(u1, y1, back), [0, y0, depth, y1], colour)
    builder.quad(face.point(u0, y1, back), face.point(u1, y1, back), face.point(u1, y1, 0), face.point(u0, y1, 0), [u0, 0, u1, depth], colour)
    builder.quad(face.point(u0, y0, 0), face.point(u1, y0, 0), face.point(u1, y0, back), face.point(u0, y0, back), [u0, 0, u1, depth], colour)
  }
  rects.push([start, face.length, from, to])
  for (const [u0, u1, y0, y1] of rects) if (u1 - u0 > 0.005 && y1 - y0 > 0.005) face.panel({ builder, rect: [u0, u1, y0, y1], uv: [u0, y0 - from, u1, y1 - from], colour })
}
