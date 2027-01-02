import { ShapeUtils, Vector2 } from 'three/webgpu'
import type { FontName, GlyphData } from './sign-data'

/** One outline with its holes and the triangles that fill it, in font sizes; faces name the same triangles by the number of their points in all loops */
export interface Piece { loops: Vector2[][]; triangles: [Vector2, Vector2, Vector2][]; faces: number[][] }
interface PlacedPiece { piece: Piece; x: number }
export interface TextLine { width: number; cap: number; pieces: PlacedPiece[] }

const gapBetweenRuns = 0.3

/** Turns text into outlines, the same ones for the raised letters nearby and the picture used from afar */
export class GlyphSet {
  static readonly gap = gapBetweenRuns
  private readonly pieces = new Map<string, Piece[]>()

  constructor(private readonly data: GlyphData) {}

  cap(font: FontName) {
    return this.data[font].cap / 1000
  }

  lay({ text, font, isRim = false }: { text: string; font: FontName; isRim?: boolean }): TextLine {
    const { pairs, cap } = this.data[font]
    const placed: PlacedPiece[] = []
    let x = 0
    const characters = [...text]
    characters.forEach((character, i) => {
      for (const piece of this.find({ character, font, isRim })) placed.push({ piece, x })
      x += (this.glyph({ character, font, isRim: false })[0] + (pairs[character + (characters[i + 1] ?? '')] ?? 0)) / 1000
    })
    return { width: x, cap: cap / 1000, pieces: placed }
  }

  private glyph({ character, font, isRim }: { character: string; font: FontName; isRim: boolean }) {
    const { glyphs, rims } = this.data[font]
    const glyph = (isRim ? rims : glyphs)?.[character]
    if (!glyph) throw new Error(`No outline of ${character} in ${font}, run scripts/bake-signs.py`)
    return glyph
  }

  private find({ character, font, isRim }: { character: string; font: FontName; isRim: boolean }) {
    const key = `${font}${isRim ? 'rim' : ''}${character}`
    const known = this.pieces.get(key)
    if (known) return known
    const pieces = createPieces(this.glyph({ character, font, isRim })[1])
    this.pieces.set(key, pieces)
    return pieces
  }
}

/** Every outline gets the holes that lie inside it; loops run counter-clockwise, holes clockwise */
function createPieces(contours: number[][]) {
  const loops = contours.map((flat) => Array.from({ length: flat.length / 2 }, (_, i) => new Vector2(flat[i * 2] / 1000, flat[i * 2 + 1] / 1000)))
  const depths = loops.map((loop, i) => loops.filter((other, k) => k !== i && isInside(loop[0], other)).length)
  return loops.flatMap((loop, i): Piece[] => {
    if (depths[i] % 2) return []
    const holes = loops.filter((hole, k) => depths[k] === depths[i] + 1 && isInside(hole[0], loop)).map((hole) => turn(hole, false))
    const outer = turn(loop, true)
    const points = [outer, ...holes].flat()
    const faces = ShapeUtils.triangulateShape(outer, holes)
    const triangles = faces.map(([a, b, c]): [Vector2, Vector2, Vector2] => [points[a], points[b], points[c]])
    return [{ loops: [outer, ...holes], triangles, faces }]
  })
}

function turn(loop: Vector2[], isLeft: boolean) {
  return ShapeUtils.area(loop) > 0 === isLeft ? loop : [...loop].reverse()
}

function isInside({ x, y }: Vector2, loop: Vector2[]) {
  return loop.filter((a, i) => {
    const b = loop[(i + 1) % loop.length]
    return a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
  }).length % 2 === 1
}
