import { RGFormat, type Texture } from 'three/webgpu'
import { Background } from '../background/background'
import { nextFrame } from '../next-frame'
import { colourFormats, numberFormats } from './block-formats'
import { splitLevels } from './join-levels'
import { laterPictures, type LaterPicture } from './later-pictures'
import { packing, type Blocks } from './packing'
import { swapPicture, type PackedPicture } from './swap-picture'

/** Milliseconds after the opening in which people and traffic arrive and nothing else should ask for a frame */
const calm = 8000
/** Rows of a drawn sheet that are read from its canvas in one frame */
const stripRows = 256

const state: { running: Promise<void> | undefined } = { running: undefined }

/** Packs the pictures that started as plain pixels (later-pictures.ts), once the place has opened: scans and drawn sheets as blocks where the graphics chip reads them, normals as two numbers on every chip. One picture at a time in a worker, and at most one reaches the chip in a frame, so that no frame gets long; the list may grow meanwhile, and whoever adds to it later calls this again. between is the number of frames between two pictures, so that no frame takes two of them; 0 at the start, when nothing is shown yet and the plain pictures never reach the chip */
export function packLaterPictures({ wait = calm, workers = 1, between = 3 }: { wait?: number; workers?: number; between?: number } = {}) {
  state.running ??= packAll({ wait, workers, between }).finally(() => { state.running = undefined })
  return state.running
}

/** workers is also the number of pictures that are packed at once: one after the opening, when the place has enough to do, more when a visitor waits for another detail */
async function packAll({ wait, workers, between }: { wait: number; workers: number; between: number }) {
  await new Promise((resolve) => setTimeout(resolve, wait))
  const blocks = await packing
  const background = new Background({ most: workers })
  for (let pictures = laterPictures.splice(0, workers); pictures.length > 0; pictures = laterPictures.splice(0, workers)) {
    const ready = await Promise.all(pictures.map((picture) => packUnlessGone({ picture, blocks, background })))
    for (const one of ready) {
      if (!one) continue
      swapPicture(one)
      for (let frame = 0; frame < between; frame++) await nextFrame()
    }
  }
  background.finish()
}

/** Nothing for a picture that stays as it is, or that somebody disposed of meanwhile: whoever has no more use for it must not get it back */
async function packUnlessGone({ picture, blocks, background }: { picture: LaterPicture; blocks: Blocks; background: Background }) {
  const { map } = picture
  const seen = { isGone: false }
  const note = () => { seen.isGone = true }
  map.addEventListener('dispose', note)
  const packed = await pack({ picture, blocks, background })
  map.removeEventListener('dispose', note)
  return packed && !seen.isGone ? { map, ...packed } : undefined
}

/** What takes the place of the picture; nothing for one that stays as it is */
async function pack({ picture, blocks, background }: { picture: LaterPicture; blocks: Blocks; background: Background }): Promise<PackedPicture | undefined> {
  const { map, kind } = picture
  if (kind === 'sheet') return blocks.colour && packSheet({ map, blocks: blocks.colour, background })
  if (kind === 'coverage') return blocks.numbers && packCoverage({ map, blocks: blocks.numbers, background })
  const { file, side } = picture
  const format = kind === 'normal' ? RGFormat : kind === 'rough' ? blocks.numbers && numberFormats.one[blocks.numbers] : blocks.colour && colourFormats[blocks.colour]
  if (!format) return undefined
  const [{ data, width, height }] = await background.run('scan', { file: await file.arrayBuffer(), kind, side, blocks })
  if (kind === 'normal') return { levels: splitLevels({ data, width, height, pixelBytes: 2 }), format, isBlocks: false }
  return { levels: splitLevels({ data, width, height, blockBytes: kind === 'rough' ? 8 : 16 }), format, isBlocks: true }
}

async function packCoverage({ map, blocks, background }: { map: Texture; blocks: NonNullable<Blocks['numbers']>; background: Background }): Promise<PackedPicture | undefined> {
  const { image } = map
  if (!(image instanceof Object) || !('data' in image) || !(image.data instanceof Uint8Array)) return undefined
  const [{ data, width, height }] = await background.run('coverage', { data: new Uint8Array(image.data), width: map.width, height: map.height, blocks })
  return { levels: splitLevels({ data, width, height, blockBytes: 8 }), format: numberFormats.one[blocks], isBlocks: true }
}

async function packSheet({ map, blocks, background }: { map: Texture; blocks: NonNullable<Blocks['colour']>; background: Background }): Promise<PackedPicture | undefined> {
  const canvas = map.image
  // blocks are 4 by 4 pixels
  if (!(canvas instanceof HTMLCanvasElement) || canvas.width % 4 !== 0 || canvas.height % 4 !== 0) return undefined
  // reading a whole sheet from its canvas at once holds up a frame
  const strips: ImageBitmap[] = []
  for (let top = 0; top < canvas.height; top += stripRows) {
    strips.push(await createImageBitmap(canvas, 0, top, canvas.width, Math.min(stripRows, canvas.height - top), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
    await nextFrame()
  }
  const [{ data, width, height }] = await background.run('sheet', { strips, isFlipped: map.flipY, isPremultiplied: map.premultiplyAlpha, blocks })
  for (const strip of strips) strip.close()
  return { levels: splitLevels({ data, width, height }), format: colourFormats[blocks], isBlocks: true }
}
