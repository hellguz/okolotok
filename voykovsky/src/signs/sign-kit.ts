import type { Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../geometry/mesh-builder'
import type { Area } from '../world/area'
import type { BodyBuilder } from './body-builder'
import type { FlatBuilder } from './flat-builder'
import type { GlyphSet } from './glyph-set'
import type { TextAtlas } from './text-atlas'

/** Everything the parts of a sign are added to */
export interface SignKit {
  area: Area
  glyphs: GlyphSet
  atlas: TextAtlas
  body: BodyBuilder
  /** Raised letters, only drawn nearby */
  letters: BodyBuilder
  /** Print seen from any distance, in the order it was painted */
  flat: FlatBuilder
  /** Sharp print, only drawn nearby */
  print: PrintCells
  /** Light thrown on walls and pavement */
  pools: MeshBuilder
}

/** One builder for every square of the map */
export interface PrintCells { at: (point: Vector3) => FlatBuilder }
