import { packAstcBlocks } from '../textures/pack-astc-blocks'
import { packing } from '../textures/packing'
import { drawLeafPicture, type LeafLevel, type LeafPicture } from './draw-leaf-picture'

/** A leaf picture in all sizes, as packed blocks for the chips of phones and plain for all others */
export async function drawPackedLeaves(picture: LeafPicture): Promise<LeafLevel[]> {
  const levels = drawLeafPicture(picture)
  const { colour } = await packing
  return colour === 'astc' ? packAstcBlocks(levels) : levels
}
