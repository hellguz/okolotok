import type { PixelLevel } from './pixel-level'

/** Steps of the table from light back to the stored number */
const lightSteps = 4096
const tables: { toLight?: Float32Array; toStored?: Uint8Array } = {}

/** A picture and all its smaller sizes down to one pixel, each the mean of two by two pixels of the one before, as the graphics chip makes them. isColour says that the first three numbers of a pixel are sRGB, whose light is what gets averaged */
export function listLevels({ data, width, height, channels, isColour = false }: PixelLevel & { channels: number; isColour?: boolean }): PixelLevel[] {
  const levels: PixelLevel[] = [{ data, width, height }]
  for (let last = levels[0]; last.width > 1 || last.height > 1; last = levels[levels.length - 1]) levels.push(halve({ ...last, channels, isColour }))
  return levels
}

function halve({ data, width, height, channels, isColour }: PixelLevel & { channels: number; isColour: boolean }): PixelLevel {
  const [wide, tall] = [Math.max(width >> 1, 1), Math.max(height >> 1, 1)]
  // an odd side loses no row or column: dropping it at every size would move the smallest ones by many metres on a map of the area
  if (width > 1 && width % 2 === 1 || height > 1 && height % 2 === 1) return squeeze({ data, width, height, channels, isColour })
  const small = new Uint8Array(wide * tall * channels)
  const toLight = isColour ? (tables.toLight ??= createLightTable()) : undefined
  const toStored = isColour ? (tables.toStored ??= createStoredTable()) : undefined
  // whole pixels at once: drawings are mostly of one colour, whose mean is itself
  const [whole, wholeSmall] = [readWhole({ data, channels }), readWhole({ data: small, channels })]
  for (let y = 0; y < tall; y++) {
    const upper = Math.min(y * 2, height - 1) * width
    const lower = Math.min(y * 2 + 1, height - 1) * width
    for (let x = 0; x < wide; x++) {
      const [left, right] = [Math.min(x * 2, width - 1), Math.min(x * 2 + 1, width - 1)]
      if (whole && wholeSmall && whole[upper + left] === whole[upper + right] && whole[upper + left] === whole[lower + left] && whole[upper + left] === whole[lower + right]) {
        wholeSmall[y * wide + x] = whole[upper + left]
        continue
      }
      const [a, b, c, d] = [(upper + left) * channels, (upper + right) * channels, (lower + left) * channels, (lower + right) * channels]
      const to = (y * wide + x) * channels
      for (let channel = 0; channel < channels; channel++) {
        if (toLight && toStored && channel < 3) small[to + channel] = toStored[Math.round((toLight[data[a + channel]] + toLight[data[b + channel]] + toLight[data[c + channel]] + toLight[data[d + channel]]) * (lightSteps - 1) / 4)]
        else small[to + channel] = (data[a + channel] + data[b + channel] + data[c + channel] + data[d + channel] + 2) >> 2
      }
    }
  }
  return { data: small, width: wide, height: tall }
}

/** Half the size for a picture with an odd side: every new pixel lies at its true place between two rows and two columns of the old ones, as on the graphics chip */
function squeeze({ data, width, height, channels, isColour }: PixelLevel & { channels: number; isColour: boolean }): PixelLevel {
  const [wide, tall] = [Math.max(width >> 1, 1), Math.max(height >> 1, 1)]
  const small = new Uint8Array(wide * tall * channels)
  const toLight = isColour ? (tables.toLight ??= createLightTable()) : undefined
  const toStored = isColour ? (tables.toStored ??= createStoredTable()) : undefined
  for (let y = 0; y < tall; y++) {
    const fromTop = Math.max((y + 0.5) * height / tall - 0.5, 0)
    const upper = Math.floor(fromTop)
    const lower = Math.min(upper + 1, height - 1)
    const down = fromTop - upper
    for (let x = 0; x < wide; x++) {
      const fromLeft = Math.max((x + 0.5) * width / wide - 0.5, 0)
      const left = Math.floor(fromLeft)
      const right = Math.min(left + 1, width - 1)
      const along = fromLeft - left
      const [a, b, c, d] = [(upper * width + left) * channels, (upper * width + right) * channels, (lower * width + left) * channels, (lower * width + right) * channels]
      const to = (y * wide + x) * channels
      for (let channel = 0; channel < channels; channel++) {
        const light = toLight && channel < 3 ? toLight : undefined
        const top = mixPair({ first: data[a + channel], second: data[b + channel], share: along, light })
        const bottom = mixPair({ first: data[c + channel], second: data[d + channel], share: along, light })
        const mean = top + (bottom - top) * down
        small[to + channel] = light && toStored ? toStored[Math.round(mean * (lightSteps - 1))] : Math.round(mean)
      }
    }
  }
  return { data: small, width: wide, height: tall }
}

/** Between two stored numbers, or between their light where a table for it is given */
function mixPair({ first, second, share, light }: { first: number; second: number; share: number; light?: Float32Array }) {
  const [from, to] = light ? [light[first], light[second]] : [first, second]
  return from + (to - from) * share
}

/** The same memory as one number per pixel, where the pixels have two or four bytes and lie so that they can be read like that */
function readWhole({ data, channels }: { data: Uint8Array<ArrayBuffer>; channels: number }) {
  if (data.byteOffset % channels !== 0 || data.length % channels !== 0) return undefined
  return channels === 4 ? new Uint32Array(data.buffer, data.byteOffset, data.length / 4) : channels === 2 ? new Uint16Array(data.buffer, data.byteOffset, data.length / 2) : undefined
}

function createLightTable() {
  return Float32Array.from({ length: 256 }, (_, stored) => toLight(stored / 255))
}

/** The stored number whose light is nearest to each step */
function createStoredTable() {
  return Uint8Array.from({ length: lightSteps }, (_, step) => Math.round(toStored(step / (lightSteps - 1)) * 255))
}

function toLight(stored: number) {
  return stored <= 0.04045 ? stored / 12.92 : ((stored + 0.055) / 1.055) ** 2.4
}

function toStored(light: number) {
  return light <= 0.0031308 ? light * 12.92 : 1.055 * light ** (1 / 2.4) - 0.055
}
