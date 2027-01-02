import { joinLevels } from '../textures/join-levels'
import { listLevels } from '../textures/list-levels'
import { packColours } from '../textures/pack-colours'
import { packNumbers } from '../textures/pack-numbers'
import type { Blocks } from '../textures/packing'
import type { PixelLevel } from '../textures/pixel-level'

/** One picture of a scanned surface as a file, the pixels across that the device can afford, and which packed blocks its graphics chip reads */
export interface ScanOrder { file: ArrayBuffer; kind: 'color' | 'normal' | 'rough'; side: number; blocks: Blocks }

/** One picture of a scan in all its sizes, one after the other: colour as BC7 or ASTC blocks and roughness as BC4 or EAC blocks, a quarter and half of the bytes, where the chip reads blocks; a normal as x and y of its direction, two numbers per pixel and half of the bytes, on every chip, since blocks would bend steep normals by degrees. Unpacked as the page unpacks it at the start, so the pixels are the same. Needs no page, so that a worker can do it */
export async function packScan({ file, kind, side, blocks }: ScanOrder) {
  const picture = await createImageBitmap(new Blob([file]), { colorSpaceConversion: 'none', imageOrientation: 'flipY', resizeWidth: side, resizeQuality: 'high' })
  const { width, height } = picture
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('A 2D canvas is needed to read a scan')
  context.drawImage(picture, 0, 0)
  picture.close()
  const pixels = new Uint8Array(context.getImageData(0, 0, width, height).data.buffer)
  if (kind === 'normal') return [{ data: joinLevels(listLevels({ data: pixels, width, height, channels: 4 }).map(takeDirection)), width, height }]
  if (kind === 'rough') {
    if (!blocks.numbers) throw new Error('The roughness of a scan is only packed for a chip that reads blocks of numbers')
    return [{ data: joinLevels(packNumbers({ levels: listLevels({ data: takeRed(pixels), width, height, channels: 1 }), channels: 1, blocks: blocks.numbers })), width, height }]
  }
  if (!blocks.colour) throw new Error('The colour of a scan is only packed for a chip that reads blocks of colours')
  return [{ data: joinLevels(packColours({ levels: listLevels({ data: pixels, width, height, channels: 4, isColour: true }), blocks: blocks.colour })), width, height }]
}

/** The scan of the roughness is grey, so one number per pixel holds all of it */
function takeRed(pixels: Uint8Array) {
  const red = new Uint8Array(pixels.length / 4)
  for (let i = 0; i < red.length; i++) red[i] = pixels[i * 4]
  return red
}

/** Of a normal, whose length says nothing, x and y at the length of one: z follows from them in the shader (read-scan-normal.ts). Smaller sizes are the means of whole normals, as the chip makes them, before they lose z */
function takeDirection({ data, width, height }: PixelLevel): PixelLevel {
  const flat = new Uint8Array(width * height * 2)
  for (let i = 0; i < width * height; i++) {
    const [x, y, z] = [data[i * 4] / 127.5 - 1, data[i * 4 + 1] / 127.5 - 1, data[i * 4 + 2] / 127.5 - 1]
    const length = Math.hypot(x, y, z) || 1
    flat[i * 2] = Math.round((x / length + 1) * 127.5)
    flat[i * 2 + 1] = Math.round((y / length + 1) * 127.5)
  }
  return { data: flat, width, height }
}
