import { joinLevels } from '../textures/join-levels'
import { listLevels } from '../textures/list-levels'
import { packAstcBlocks } from '../textures/pack-astc-blocks'
import { packing } from '../textures/packing'
import { paintCoverTile } from './paint-cover-tile'

/** One part of the cover tile as the graphics chip wants it: plain pixels of its layers, or for chips of phones packed blocks, layer by layer with all smaller sizes of each, as such a chip cannot make those itself */
export async function packCoverTile(order: Parameters<typeof paintCoverTile>[0]) {
  const pixels = paintCoverTile(order)
  const { colour } = await packing
  if (colour !== 'astc') return [{ pixels, isPacked: false }]
  const { size } = order
  const bytes = size * size * 4
  const layers = Array.from({ length: pixels.length / bytes }, (_, i) => listLevels({ data: pixels.subarray(i * bytes, (i + 1) * bytes), width: size, height: size, channels: 4 }))
  return [{ pixels: joinLevels(layers.flatMap(packAstcBlocks)), isPacked: true }]
}
