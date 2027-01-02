import { decodePicture } from './decode-picture'

/** Pixels of a map with four numbers each; red is the place of red among them, green always comes second */
export interface MapPixels { data: Uint8Array; stride: number; red: number; width: number; height: number }

/** The numbers of a PNG or a lossless WebP. Fails where the browser cannot unpack it without a canvas */
export async function decodeMap(file: ArrayBuffer): Promise<MapPixels> {
  const isWebp = new Uint8Array(file, 0, 1)[0] === 'R'.charCodeAt(0)
  const { stored: data, planes: [{ stride }], format, width, height } = await decodePicture({ file, type: isWebp ? 'image/webp' : 'image/png' })
  if (!format || !/^(BGR|RGB)[AX]$/.test(format)) throw new Error(`The browser unpacks a map as ${format}`)
  return { data, stride, red: format.startsWith('B') ? 2 : 0, width, height }
}
