import { joinLevels } from './join-levels'
import { listLevels } from './list-levels'
import { packNumbers } from './pack-numbers'
import type { Blocks } from './packing'
import type { PixelLevel } from './pixel-level'

/** A picture with one number per pixel as blocks, with all its smaller sizes. Needs no page, so that a worker can do it */
export function packCoverage({ data, width, height, blocks }: PixelLevel & { blocks: NonNullable<Blocks['numbers']> }) {
  return [{ data: joinLevels(packNumbers({ levels: listLevels({ data, width, height, channels: 1 }), channels: 1, blocks })), width, height }]
}
