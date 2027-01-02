import { joinLevels } from './join-levels'
import { listLevels } from './list-levels'
import { packAstcBlocks } from './pack-astc-blocks'

/** Rows that are read from the picture at once, so that it is not in memory three times */
const stripRows = 256

/** A map of the area, whose colours are numbers, as the blocks of phones in all sizes. Blocks are 4 by 4 pixels, so that a picture whose sides are no multiple of that grows by the one to three that are missing */
export async function packMask({ file }: { file: ArrayBuffer }) {
  const picture = await createImageBitmap(new Blob([file]), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })
  const [width, height] = [Math.ceil(picture.width / 4) * 4, Math.ceil(picture.height / 4) * 4]
  const context = new OffscreenCanvas(width, stripRows).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('A map of the area cannot be read')
  context.imageSmoothingQuality = 'high'
  const data = new Uint8Array(width * height * 4)
  for (let top = 0; top < height; top += stripRows) {
    const rows = Math.min(stripRows, height - top)
    context.drawImage(picture, 0, -top, width, height)
    data.set(context.getImageData(0, 0, width, rows).data, top * width * 4)
  }
  picture.close()
  return [{ data: joinLevels(packAstcBlocks(listLevels({ data, width, height, channels: 4 }))), width, height }]
}
