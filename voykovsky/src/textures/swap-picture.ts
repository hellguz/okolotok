import type { CompressedPixelFormat, PixelFormat, Texture } from 'three/webgpu'
import type { PixelLevel } from './pixel-level'

/** All sizes of a picture as the graphics chip gets them, as blocks or as plain numbers */
export interface PackedPicture { levels: PixelLevel[]; format: PixelFormat | CompressedPixelFormat; isBlocks: boolean }

const nothing = new Uint8Array()

/** The picture of plain pixels on the chip goes and three.js makes the new one at the next frame, in which the picture is drawn as ever: between two frames there is nothing to see. three.js tells blocks and plain numbers from a picture of the browser by these marks alone. The page keeps no copy once the chip has its own */
export function swapPicture({ map, levels, format, isBlocks }: PackedPicture & { map: Texture }) {
  const [{ data, width, height }] = levels
  // one that never reached the chip still holds its pixels
  if (map.image instanceof ImageBitmap) map.image.close()
  map.dispose()
  Object.assign(map, isBlocks ? { isCompressedTexture: true, isCanvasTexture: false, isDataTexture: false } : { isCompressedTexture: false, isCanvasTexture: false, isDataTexture: true }, { image: { data, width, height }, format })
  map.mipmaps = levels
  map.flipY = false
  map.generateMipmaps = false
  map.unpackAlignment = 1
  map.onUpdate = () => {
    map.mipmaps = levels.map((level) => ({ ...level, data: nothing }))
    Object.assign(map, { image: { data: nothing, width, height } })
  }
  map.needsUpdate = true
}
