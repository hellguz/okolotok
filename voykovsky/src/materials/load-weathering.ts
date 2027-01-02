import { RepeatWrapping, Texture } from 'three/webgpu'
import { config } from '../config'
import { siteFiles } from '../storage/site-files'

/** All of them, for resizeWeathering() */
const maps: Texture[] = []

/** Shapes of dirt from scripts/bake-weathering.py; walls are clean until they have arrived */
export function loadWeathering() {
  const map = new Texture()
  maps.push(map)
  map.flipY = false
  map.wrapS = RepeatWrapping
  map.wrapT = RepeatWrapping
  map.anisotropy = 4
  void fill(map)
  return map
}

/** Reads the shapes again with the width of config.picture.texturePixels, after that has changed */
export async function resizeWeathering() {
  await Promise.all(maps.map(fill))
}

async function fill(map: Texture) {
  const response = await siteFiles.load(new URL('./weathering.jpg', import.meta.url).href.replace(new URL('./', document.baseURI).href, ''))
  if (!response.ok) throw new Error(`${response.status} for weathering.jpg`)
  const image = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', resizeWidth: config.picture.texturePixels, resizeQuality: 'high' })
  map.dispose()
  map.image = image
  map.onUpdate = () => image.close()
  map.needsUpdate = true
}
