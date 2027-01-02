import { Vector3 } from 'three/webgpu'
import type { GlyphSet } from '../signs/glyph-set'
import { addTramLetters } from '../trams/add-tram-letters'
import type { TramParts } from '../trams/tram-parts'

/** Eight made-up digits on both sides of a freight car */
export function addWagonNumber({ parts, glyphs, number, x, y, z, height = 0.26 }: { parts: TramParts; glyphs: GlyphSet; number: string; x: number; y: number; z: number; height?: number }) {
  parts.use({ paint: 'wagonLetters' })
  for (const side of [-1, 1]) addTramLetters({ kit: { parts, glyphs, glass: parts, bones: new Map(), isNear: true }, text: number, font: 'sans', middle: new Vector3(-side * x, y, side * (z + 0.006)), right: new Vector3(side, 0, 0), height })
}
