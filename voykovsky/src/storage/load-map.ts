import { Texture } from 'three/webgpu'
import { siteFiles } from './site-files'

/** A map of the area that is unpacked once and stays so, because the page reads places of it again and again; an image element may be unpacked anew each time. path is relative to the page; file is for who has it already */
export async function loadMap(path: string, file = siteFiles.loadBlob(path)): Promise<Texture<ImageBitmap>> {
  const map = new Texture(await createImageBitmap(await file, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))
  map.name = path
  map.flipY = false
  map.needsUpdate = true
  return map
}
