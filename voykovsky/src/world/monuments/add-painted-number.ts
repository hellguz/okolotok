import type { Color } from 'three/webgpu'
import type { Point3, Spot } from '../street/spot'

/** Strokes of the digits in a field 0.95 wide and 1.7 high */
const digits: Record<string, [number, number][]> = {
  0: [[0.2, 0], [0, 0.3], [0, 1.4], [0.2, 1.7], [0.7, 1.7], [0.9, 1.4], [0.9, 0.3], [0.7, 0], [0.2, 0]],
  2: [[0, 1.4], [0.2, 1.7], [0.7, 1.7], [0.9, 1.45], [0.9, 1.1], [0, 0], [0.95, 0]],
  3: [[0, 1.7], [0.9, 1.7], [0.4, 1.02], [0.7, 1.02], [0.92, 0.8], [0.92, 0.3], [0.65, 0], [0.2, 0], [0, 0.25]],
  4: [[0.7, 0], [0.7, 1.7], [0, 0.5], [0.95, 0.5]],
  5: [[0.85, 1.7], [0.1, 1.7], [0.05, 0.95], [0.6, 1.05], [0.9, 0.75], [0.9, 0.3], [0.65, 0], [0.2, 0], [0, 0.25]],
}
const step = 1.4

/** Number painted with a brush; place turns metres to the reader's right and up into a point on the surface */
export function addPaintedNumber({ spot, text, height, stroke, colour, place }: { spot: Spot; text: string; height: number; stroke: number; colour: Color; place: (right: number, up: number) => Point3 }) {
  const scale = height / 1.7
  ;[...text].forEach((digit, index) => {
    const line = digits[digit]
    if (!line) throw new Error(`No strokes for the digit ${digit}`)
    for (let i = 1; i < line.length; i++) {
      const [[a, b], [c, d]] = [line[i - 1], line[i]].map(([x, y]) => [(x + index * step) * scale, y * scale])
      const length = Math.hypot(c - a, d - b)
      const [x, y] = [((c - a) / length) * stroke * 0.5, ((d - b) / length) * stroke * 0.5]
      const corner = (u: number, v: number, along: number, side: number) => place(u + x * along * 0.7 - y * side, v + y * along * 0.7 + x * side)
      spot.quad({ material: 'metal', corners: [corner(a, b, -1, -1), corner(c, d, 1, -1), corner(c, d, 1, 1), corner(a, b, -1, 1)], colour })
    }
  })
}
