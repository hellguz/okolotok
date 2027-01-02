import type { PaletteName } from './palettes'

/** colours is the palette, and strength how far the picture is painted with it: 0 keeps the natural colours */
export interface LookSettings { amount: number; size: number; colours: PaletteName; strength: number }

/** isRelative sizes are factors, all others points of the screen */
interface Slider { label: string; from: number; to: number; isRelative?: boolean }

/** effect is the texture; isCarried moves its pattern along when the head turns; sharpest is the largest share of width and height worth drawing under a coarse texture */
export interface Look { label: string; effect: 'clean' | 'grain' | 'dither' | 'halftone' | 'smoke' | 'glass' | 'silk'; amount: Slider; size?: Slider; settings: LookSettings; isCarried?: boolean; sharpest?: number }

export const realistic = 'realistic'

/** All looks beside the realistic one; another entry with one of the effects is a new look */
export const looks: Record<string, Look> = {
  clean: { label: 'Clean', effect: 'clean', amount: { label: 'separate the colours', from: 0, to: 1 }, settings: { amount: 0.5, size: 1, colours: 'velvet', strength: 0.85 } },
  grain: { label: 'Grain', effect: 'grain', amount: { label: 'grain', from: 0, to: 1 }, size: { label: 'grain size', from: 1, to: 4 }, settings: { amount: 0.5, size: 1, colours: 'sand', strength: 0.6 }, isCarried: true },
  dither: { label: 'Dither', effect: 'dither', amount: { label: 'mixing of steps', from: 0, to: 1 }, size: { label: 'dot size', from: 1, to: 8 }, settings: { amount: 1, size: 3, colours: 'ember', strength: 1 }, isCarried: true, sharpest: 0.6 },
  halftone: { label: 'Halftone', effect: 'halftone', amount: { label: 'print', from: 0, to: 1 }, size: { label: 'dot distance', from: 3, to: 16 }, settings: { amount: 0.9, size: 6, colours: 'riso', strength: 0.35 }, isCarried: true, sharpest: 0.72 },
  smoke: { label: 'Smoke', effect: 'smoke', amount: { label: 'smoke', from: 0, to: 1 }, size: { label: 'billow size', from: 0.3, to: 3, isRelative: true }, settings: { amount: 0.7, size: 1, colours: 'ember', strength: 0.9 } },
  glass: { label: 'Ribbed glass', effect: 'glass', amount: { label: 'bending', from: 0, to: 1 }, size: { label: 'rib width', from: 8, to: 120 }, settings: { amount: 0.4, size: 28, colours: 'ember', strength: 0 } },
  silk: { label: 'Silk', effect: 'silk', amount: { label: 'silk', from: 0, to: 1 }, size: { label: 'fold size', from: 0.3, to: 3, isRelative: true }, settings: { amount: 0.7, size: 1, colours: 'velvet', strength: 0.9 } },
}
