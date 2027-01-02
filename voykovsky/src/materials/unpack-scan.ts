import { decodePicture } from '../storage/decode-picture'

/** The pictures of one scan as files: colour, and for all but the largest layer normal, roughness and height. luminance holds the shares of red, green and blue in the brightness, where only that is wanted */
export interface PackedScan { maps: ArrayBuffer[]; side: number; luminance: number[] | undefined }

/** colours has one number per pixel where peak is given, else four; relief holds normal x, normal y, roughness and height */
export interface UnpackedScan { colours: Uint8Array; relief: Uint8Array | undefined; peak: number | undefined }

/** Share of the pixels of a scan that may be brighter than the peak kept for it; they lose what is above */
const clipped = 0.0001
const toneSteps = 4096
/** Light of each of the 256 values that a picture holds */
const lightOf = Array.from({ length: 256 }, (_, value) => (value <= 10 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4))

/** Turns the pictures of a scan into the numbers that the ground textures hold. Needs neither the page nor three.js, so that its worker starts quickly */
export async function unpackScan({ maps, side, luminance }: PackedScan): Promise<UnpackedScan> {
  const [colours, relief, rough, height] = await Promise.all(maps.map((file) => readPixels({ file, side })))
  const toned = luminance && storeTone({ colours, luminance })
  if (relief && rough && height) {
    for (let i = 0; i < relief.length; i += 4) {
      relief[i + 2] = rough[i]
      relief[i + 3] = height[i]
    }
  }
  return { colours: toned?.tones ?? colours, relief, peak: toned?.peak }
}

/** Writes the brightness of every pixel as a share of the peak of the scan, which it returns too. The graphics chip mixes neighbours and makes the smaller versions from light itself, as it does for colours, so a scan looks the same from any distance */
function storeTone({ colours, luminance: [red, green, blue] }: { colours: Uint8Array; luminance: number[] }) {
  const tones = new Uint8Array(colours.length / 4)
  const light = new Float32Array(tones.length)
  const counts = new Uint32Array(toneSteps + 1)
  for (let i = 0; i < light.length; i++) {
    light[i] = lightOf[colours[i * 4]] * red + lightOf[colours[i * 4 + 1]] * green + lightOf[colours[i * 4 + 2]] * blue
    counts[Math.round(light[i] * toneSteps)]++
  }
  let step = toneSteps
  for (let above = counts[step]; above < light.length * clipped && step > 1; above += counts[step]) step--
  const peak = step / toneSteps
  for (let i = 0; i < light.length; i++) tones[i] = Math.round(Math.min(light[i] / peak, 1) * 255)
  return { tones, peak }
}

/** The picture as a square of four numbers per pixel, turned upside down like TextureLoader does, so the relief keeps its direction. Scans less high than wide repeat to fill the square */
async function readPixels({ file, side }: { file: ArrayBuffer; side: number }) {
  const decoded = await decode(file).catch(() => undefined)
  if (decoded && decoded.width % side === 0 && decoded.width % decoded.height === 0) return shrink({ ...decoded, side })
  return readCanvas({ file, side })
}

/** Four numbers per pixel; fails where the browser has no such decoder or keeps the picture in another way */
async function decode(file: ArrayBuffer) {
  const { stored, planes, format, matrix, fullRange, width, height } = await decodePicture({ file, type: 'image/avif' })
  if (format === 'I444' && matrix === 'smpte170m' && fullRange) return { pixels: joinPlanes({ stored, planes, width, height }), width, height }
  if (format === 'BGRX' || format === 'BGRA') return { pixels: swapRedAndBlue(stored), width, height }
  if (format === 'RGBX' || format === 'RGBA') return { pixels: stored, width, height }
  throw new Error(`The browser unpacks a scan as ${format} with ${matrix}`)
}

/** Brightness and the two differences of colour, in full range with the shares of BT.601, as all scans are packed, as red, green and blue */
function joinPlanes({ stored, planes: [light, blueness, redness], width, height }: { stored: Uint8Array; planes: PlaneLayout[]; width: number; height: number }) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const to = (y * width + x) * 4
      const value = stored[light.offset + y * light.stride + x]
      const blue = stored[blueness.offset + y * blueness.stride + x] - 128
      const red = stored[redness.offset + y * redness.stride + x] - 128
      pixels[to] = value + 1.402 * red
      pixels[to + 1] = value - 0.344136 * blue - 0.714136 * red
      pixels[to + 2] = value + 1.772 * blue
      pixels[to + 3] = 255
    }
  }
  return pixels
}

function swapRedAndBlue(stored: Uint8Array) {
  for (let i = 0; i < stored.length; i += 4) {
    const blue = stored[i]
    stored[i] = stored[i + 2]
    stored[i + 2] = blue
  }
  return stored
}

function shrink({ pixels, width, height, side }: { pixels: Uint8Array | Uint8ClampedArray; width: number; height: number; side: number }) {
  const step = width / side
  const rows = height / step
  const square = new Uint8Array(side * side * 4)
  for (let y = 0; y < side; y++) {
    const top = (rows - 1 - (y % rows)) * step
    for (let i = 0; i < side * 4; i++) {
      const from = (top * width + (i >> 2) * step) * 4 + (i & 3)
      let sum = 0
      for (let row = 0; row < step; row++) for (let x = 0; x < step; x++) sum += pixels[from + (row * width + x) * 4]
      square[y * side * 4 + i] = Math.round(sum / (step * step))
    }
  }
  return square
}

async function readCanvas({ file, side }: { file: ArrayBuffer; side: number }) {
  const context = new OffscreenCanvas(side, side).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('No 2D canvas to unpack the ground textures')
  const image = await createImageBitmap(new Blob([file]), { colorSpaceConversion: 'none', imageOrientation: 'flipY' })
  if (image.width % image.height) throw new Error(`A scan is ${image.width} x ${image.height}, which does not fill a square`)
  const height = (side * image.height) / image.width
  for (let y = 0; y < side; y += height) context.drawImage(image, 0, y, side, height)
  image.close()
  return new Uint8Array(context.getImageData(0, 0, side, side).data.buffer)
}
