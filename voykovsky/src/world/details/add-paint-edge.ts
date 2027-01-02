import { Color } from 'three/webgpu'
import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import type { PaintDetail } from './wall-detail'

const step = 0.13
const lift = 0.003

/** Upper edge of old paint, which the brush carried unevenly onto the bare blocks above */
export function addPaintEdge({ job: { face, layers, bottom }, item: { at: [from, to], y, spill, colour, layer = 'paintedCeramic' } }: { job: FacadeJob; item: PaintDetail }) {
  const paint = new Color(colour)
  const count = Math.max(Math.round((to - from) / step), 1)
  const heights = Array.from({ length: count + 1 }, (_, i) => y + spill * scatter(Math.floor(i / 3), 7) * (0.6 + 0.4 * scatter(i, 3)))
  for (let i = 0; i < count; i++) {
    const [a, b] = [from + ((to - from) * i) / count, from + ((to - from) * (i + 1)) / count]
    const [p, q, r, s] = [face.point(a, y, lift), face.point(b, y, lift), face.point(b, heights[i + 1], lift), face.point(a, heights[i], lift)]
    layers[layer].triangle(p, q, r, paint, [a, y - bottom, b, y - bottom, b, heights[i + 1] - bottom])
    layers[layer].triangle(p, r, s, paint, [a, y - bottom, b, heights[i + 1] - bottom, a, heights[i] - bottom])
  }
}
