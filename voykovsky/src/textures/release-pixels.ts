import type { CompressedTexture, DataArrayTexture, DataTexture } from 'three/webgpu'

const nothing = new Uint8Array()

/** Lets go of the page's copy of a picture as soon as the graphics chip has its own, every time it is sent; the sizes stay, which three.js goes on reading */
export function releasePixels(texture: DataTexture | DataArrayTexture | CompressedTexture) {
  texture.onUpdate = () => {
    texture.mipmaps = (texture.mipmaps ?? []).map(({ width, height }) => ({ data: nothing, width, height }))
    texture.image = { ...texture.image, data: nothing }
  }
}
