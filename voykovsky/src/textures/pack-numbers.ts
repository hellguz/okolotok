import { packEacBlocks } from './pack-eac-blocks'
import { packNumberBlocks } from './pack-number-blocks'
import type { Blocks } from './packing'
import type { PixelLevel } from './pixel-level'

/** Pictures with one or two numbers per pixel as blocks of the family that the graphics chip reads: BC4 and BC5, or EAC, with 8 bytes per number for 4 by 4 pixels in both */
export function packNumbers({ levels, channels, blocks }: { levels: PixelLevel[]; channels: 1 | 2; blocks: NonNullable<Blocks['numbers']> }): PixelLevel[] {
  return blocks === 'bc' ? packNumberBlocks({ levels, channels }) : packEacBlocks({ levels, channels })
}
