import { Vector3 } from 'three/webgpu'
import type { FontName } from '../signs/sign-data'
import type { TramKit } from './tram-kit'
import type { Place } from './tram-parts'

/** Line of flat letters: middle is the centre of their capitals, height that of a capital; widest squeezes a long line, onto lays each corner on a curved surface */
export function addTramLetters({ kit: { parts, glyphs }, text, font, middle, right, up = new Vector3(0, 1, 0), height, widest = Infinity, onto }: { kit: TramKit; text: string; font: FontName; middle: Vector3; right: Vector3; up?: Vector3; height: number; widest?: number; onto?: (point: Vector3) => Place }) {
  const line = glyphs.lay({ text, font })
  const size = height / line.cap
  const across = Math.min(size, widest / line.width)
  const normal = new Vector3().crossVectors(right, up)
  for (const { piece, x } of line.pieces) for (const corners of piece.triangles) {
    const [a, b, c] = corners.map((corner): Place => {
      const position = middle.clone().addScaledVector(right, (corner.x + x - line.width / 2) * across).addScaledVector(up, (corner.y - line.cap / 2) * size)
      return onto ? onto(position) : { position, normal }
    })
    parts.triangle([a, b, c])
  }
}
