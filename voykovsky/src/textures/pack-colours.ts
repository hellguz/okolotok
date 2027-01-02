import { packAstcBlocks } from './pack-astc-blocks'
import { packColourBlocks } from './pack-colour-blocks'
import type { Blocks } from './packing'
import type { PixelLevel } from './pixel-level'

/** Pictures with four numbers per pixel as blocks of the family that the graphics chip reads: BC7 or ASTC, 16 bytes for 4 by 4 pixels in both */
export function packColours({ levels, blocks }: { levels: PixelLevel[]; blocks: NonNullable<Blocks['colour']> }): PixelLevel[] {
  return blocks === 'bc' ? packColourBlocks(levels) : packAstcBlocks(levels)
}
