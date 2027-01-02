import type { Texture } from 'three/webgpu'

/** The picture that a map of the area was made of, for reading places of it on the page; a map that went to the graphics chip as packed blocks keeps it beside them, see load-packed-mask.ts */
export function findPicture({ name, image, userData }: Texture): HTMLImageElement | ImageBitmap {
  const picture: unknown = userData.picture ?? image
  if (picture instanceof HTMLImageElement || picture instanceof ImageBitmap) return picture
  throw new Error(`The picture of ${name || 'a map'} cannot be read`)
}
