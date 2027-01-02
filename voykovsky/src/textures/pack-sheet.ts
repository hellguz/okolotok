import { joinLevels } from './join-levels'
import { listLevels } from './list-levels'
import { packColours } from './pack-colours'
import type { Blocks } from './packing'

/** A drawn sheet of colours as the blocks that graphics chips read without unpacking (BC7 or ASTC), with all its smaller sizes. The sheet comes in strips from top to bottom, as the page can only read it from its canvas a little at a time; isFlipped turns it upside down, as three.js does with a canvas, and isPremultiplied multiplies its colours by their opacity, as it does for a texture with premultiplyAlpha. Without blocks the sizes stay plain pixels. Needs no page, so that a worker can do it */
export function packSheet({ strips, isFlipped, isPremultiplied, blocks }: { strips: ImageBitmap[]; isFlipped: boolean; isPremultiplied: boolean; blocks: Blocks['colour'] }) {
  const [width, height] = [strips[0].width, strips.reduce((sum, strip) => sum + strip.height, 0)]
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('A 2D canvas is needed to read a drawn sheet')
  let top = 0
  for (const strip of strips) {
    context.drawImage(strip, 0, top)
    top += strip.height
    strip.close()
  }
  const data = new Uint8Array(context.getImageData(0, 0, width, height).data.buffer)
  if (isFlipped) flip({ data, width, height })
  if (isPremultiplied) multiply(data)
  const levels = listLevels({ data, width, height, channels: 4, isColour: true })
  return [{ data: joinLevels(blocks ? packColours({ levels, blocks }) : levels), width, height }]
}

/** Swaps the rows of pixels from both ends towards the middle */
function flip({ data, width, height }: { data: Uint8Array; width: number; height: number }) {
  const row = new Uint8Array(width * 4)
  for (let y = 0; y < height >> 1; y++) {
    const [upper, lower] = [y * width * 4, (height - 1 - y) * width * 4]
    row.set(data.subarray(upper, upper + row.length))
    data.copyWithin(upper, lower, lower + row.length)
    data.set(row, lower)
  }
}

/** Colours times opacity, as the numbers of the picture are, without regard to what light they stand for */
function multiply(data: Uint8Array) {
  for (let i = 0; i < data.length; i += 4) {
    const opacity = data[i + 3] / 255
    for (let channel = 0; channel < 3; channel++) data[i + channel] = Math.round(data[i + channel] * opacity)
  }
}
