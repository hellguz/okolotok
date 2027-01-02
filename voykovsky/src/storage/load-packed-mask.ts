import { CompressedTexture, type Texture } from 'three/webgpu'
import type { Background } from '../background/background'
import { colourFormats } from '../textures/block-formats'
import { splitLevels } from '../textures/join-levels'
import { packing } from '../textures/packing'
import { releasePixels } from '../textures/release-pixels'
import { loadPicture } from './load-picture'
import { siteFiles } from './site-files'

/** Pixels of the longer side up to which a map stays plain: its pixels are so large on the ground that the small errors of the blocks would bend kerbs, and it needs only 20 MB */
const longestPlain = 2048

/** A large map of the area for phones, which have no room for it in plain pixels: on the chip a quarter of the bytes at the full size, and for the page the picture as the browser keeps it. Plain on a chip that does not read the blocks of phones */
export async function loadPackedMask({ path, background, file = siteFiles.loadBlob(path) }: { path: string; background: Background; file?: Promise<Blob> }): Promise<Texture> {
  const [picture, { colour }] = await Promise.all([loadPicture(path, file), packing])
  if (colour !== 'astc' || Math.max(picture.image.width, picture.image.height) <= longestPlain) return picture
  const [{ data, width, height }] = await background.run('mask', { file: await (await file).arrayBuffer() })
  const map = new CompressedTexture(splitLevels({ data, width, height }), width, height, colourFormats.astc)
  map.name = path
  map.userData.picture = picture.image
  map.needsUpdate = true
  releasePixels(map)
  return map
}
