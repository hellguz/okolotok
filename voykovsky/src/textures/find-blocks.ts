import { config } from '../config'
import type { Blocks } from './packing'

/** Which packed blocks a graphics chip reads, if config.picture.packs wants any: those of computers (BC) where it has them, also on a chip that has both, else those of phones, ASTC for colours and EAC for numbers, which are two features that a chip may have one without the other. has says whether the chip has a feature; the renderer asks its device for every one that it has */
export function findBlocks(has: (feature: 'texture-compression-bc' | 'texture-compression-astc' | 'texture-compression-etc2') => boolean): Blocks {
  if (!config.picture.packs) return { colour: undefined, numbers: undefined }
  if (has('texture-compression-bc')) return { colour: 'bc', numbers: 'bc' }
  return { colour: has('texture-compression-astc') ? 'astc' : undefined, numbers: has('texture-compression-etc2') ? 'eac' : undefined }
}
