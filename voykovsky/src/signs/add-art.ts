import { Color, ShapeUtils, Vector2 } from 'three/webgpu'
import { addText } from './add-text'
import type { Plane } from './plane'
import type { Shape } from './sign-data'
import type { SignKit } from './sign-kit'

const roundness = 28

/** Draws a poster from its shapes, which are given in shares of the board from its lower left corner; the board is centred on the plane */
export function addArt({ kit, plane, art, size: [w, h], d = 0, glow }: { kit: SignKit; plane: Plane; art: Shape[]; size: [number, number]; d?: number; glow: number }) {
  const { flat, glyphs, atlas: { solid } } = kit
  for (const shape of art) {
    if (shape[0] === 'r') {
      const [, x0, y0, x1, y1, colour, top] = shape
      flat.quad({ corners: plane.corners([(x0 - 0.5) * w, (y0 - 0.5) * h, (x1 - 0.5) * w, (y1 - 0.5) * h], d), uv: solid, colour: new Color(colour), top: new Color(top ?? colour), glow })
    } else if (shape[0] === 'c') {
      const [, x, y, radius, paint] = shape
      const colour = new Color(paint)
      const ring = Array.from({ length: roundness }, (_, i) => (i / roundness) * Math.PI * 2).map((turn) => plane.point((x - 0.5) * w + Math.cos(turn) * radius * h, (y - 0.5) * h + Math.sin(turn) * radius * h, d))
      for (let i = 1; i < roundness - 1; i++) flat.triangle({ corners: [ring[0], ring[i], ring[i + 1]], uv: solid, colour, glow })
    } else if (shape[0] === 'p') {
      const [, paint, points] = shape
      const colour = new Color(paint)
      const outline = Array.from({ length: points.length / 2 }, (_, i) => new Vector2((points[i * 2] - 0.5) * w, (points[i * 2 + 1] - 0.5) * h))
      const ring = ShapeUtils.area(outline) < 0 ? outline.reverse() : outline
      for (const [a, b, c] of ShapeUtils.triangulateShape(ring, [])) flat.triangle({ corners: [plane.point(ring[a].x, ring[a].y, d), plane.point(ring[b].x, ring[b].y, d), plane.point(ring[c].x, ring[c].y, d)], uv: solid, colour, glow })
    } else if (shape[0] === 't') {
      const [, text, x, y, tall, colour, font, align, widest] = shape
      const wide = glyphs.lay({ text, font }).width
      const letter = Math.min((tall * h) / glyphs.cap(font), (widest * w) / wide)
      const start = (x - 0.5) * w - wide * letter * (align === 'c' ? 0.5 : align === 'r' ? 1 : 0)
      addText({ kit, plane, text, font, x: start, y: (y - 0.5) * h, size: letter, d, colour: new Color(colour), glow })
    } else {
      const [, x0, y0, x1, y1, count, paint] = shape
      const colour = new Color(paint)
      const step = ((y1 - y0) * h) / count
      for (let i = 0; i < count; i++) {
        const low = (y0 - 0.5) * h + step * i
        // the last line of every paragraph is shorter
        const right = i % 5 === 0 ? x0 + (x1 - x0) * 0.6 : x1
        flat.quad({ corners: plane.corners([(x0 - 0.5) * w, low, (right - 0.5) * w, low + step * 0.45], d), uv: solid, colour, glow })
      }
    }
  }
}
