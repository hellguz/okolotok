import type { GlyphSet } from '../signs/glyph-set'
import type { TramParts } from './tram-parts'

/** What the parts of a tram are built with: painted things, see-through things, the number of every bone, letters, and whether it is the version for close up */
export interface TramKit { parts: TramParts; glass: TramParts; bones: Map<string, number>; glyphs: GlyphSet; isNear: boolean }
