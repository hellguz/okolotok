import type { PixelLevel } from './pixel-level'

/** Bytes of a block of 4 by 4 pixels for one number */
const blockBytes = 8
/** How far the eight steps of a block lie from its middle, for each of the sixteen kinds of block that the chip knows: the first four below it, the others above */
const kinds = [
  [-3, -6, -9, -15, 2, 5, 8, 14], [-3, -7, -10, -13, 2, 6, 9, 12], [-2, -5, -8, -13, 1, 4, 7, 12], [-2, -4, -6, -13, 1, 3, 5, 12],
  [-3, -6, -8, -12, 2, 5, 7, 11], [-3, -7, -9, -11, 2, 6, 8, 10], [-4, -7, -8, -11, 3, 6, 7, 10], [-3, -5, -8, -11, 2, 4, 7, 10],
  [-2, -6, -8, -10, 1, 5, 7, 9], [-2, -5, -8, -10, 1, 4, 7, 9], [-2, -4, -8, -10, 1, 3, 7, 9], [-2, -5, -7, -10, 1, 4, 6, 9],
  [-3, -4, -7, -10, 2, 3, 6, 9], [-1, -2, -3, -10, 0, 1, 2, 9], [-4, -6, -8, -9, 3, 5, 7, 8], [-3, -5, -7, -9, 2, 4, 6, 8],
]
/** The chip reads 11 bits */
const most = 2047
/** Steps are looked up for whole distances from the middle up to this far to each side */
const reach = 24
const nearest = listNearest()
const values = new Float64Array(16)
const steps = new Uint8Array(16)
const bestSteps = new Uint8Array(16)

/** Pictures with one or two numbers per pixel as EAC blocks, which phones read where others read BC4 and BC5, with as many bytes: a middle, how far apart the steps lie, and eight steps of one of sixteen kinds. One value fills a block exactly, and the highest and lowest of a block are met nearly */
export function packEacBlocks({ levels, channels }: { levels: PixelLevel[]; channels: 1 | 2 }): PixelLevel[] {
  return levels.map((level) => packLevel({ ...level, channels }))
}

function packLevel({ data, width, height, channels }: PixelLevel & { channels: number }): PixelLevel {
  const [across, down] = [Math.ceil(width / 4), Math.ceil(height / 4)]
  const packed = new Uint8Array(across * down * blockBytes * channels)
  for (let row = 0; row < down; row++) {
    for (let column = 0; column < across; column++) {
      const to = (row * across + column) * blockBytes * channels
      for (let channel = 0; channel < channels; channel++) {
        readBlock({ data, width, height, column, row, channel, channels })
        writeHalf({ packed, to: to + channel * blockBytes })
      }
    }
  }
  return { data: packed, width, height }
}

/** One number of the sixteen pixels of a block, column after column as these blocks want them, in the 11 bits of the chip; pixels beyond the edge repeat the last */
function readBlock({ data, width, height, column, row, channel, channels }: PixelLevel & { column: number; row: number; channel: number; channels: number }) {
  for (let y = 0; y < 4; y++) {
    const line = Math.min(row * 4 + y, height - 1) * width
    for (let x = 0; x < 4; x++) values[x * 4 + y] = data[(line + Math.min(column * 4 + x, width - 1)) * channels + channel] * most / 255
  }
}

/** Middle, distance of the steps and kind of block, then three bits for each pixel, the highest bit first */
function writeHalf({ packed, to }: { packed: Uint8Array; to: number }) {
  let [low, high] = [most, 0]
  for (let i = 0; i < 16; i++) {
    if (values[i] < low) low = values[i]
    if (values[i] > high) high = values[i]
  }
  const best = { miss: Infinity, middle: 0, spread: 0, kind: 0 }
  for (let kind = 0; kind < kinds.length && best.miss > 0; kind++) {
    const width = kinds[kind][7] - kinds[kind][3]
    // no spread means an eighth of the smallest one, for blocks that hardly change
    const spread = Math.min(Math.round((high - low) / 8 / width), 15)
    const unit = spread === 0 ? 1 : spread * 8
    const middle = Math.min(Math.max(Math.round(((low + high + unit) / 2 - 4) / 8), 0), 255)
    const miss = measure({ kind, middle: middle * 8 + 4, unit, limit: best.miss })
    if (miss >= best.miss) continue
    Object.assign(best, { miss, middle, spread, kind })
    bestSteps.set(steps)
  }
  packed[to] = best.middle
  packed[to + 1] = best.spread * 16 + best.kind
  for (let half = 0; half < 2; half++) {
    let bits = 0
    for (let i = 0; i < 8; i++) bits = bits * 8 + bestSteps[half * 8 + i]
    for (let byte = 0; byte < 3; byte++) packed[to + 2 + half * 3 + byte] = (bits >> (16 - byte * 8)) & 255
  }
}

/** Gives every pixel the step nearest to it; the squared miss, as soon as it is known to be over the limit */
function measure({ kind, middle, unit, limit }: { kind: number; middle: number; unit: number; limit: number }) {
  const [list, around] = [kinds[kind], nearest[kind]]
  let miss = 0
  for (let i = 0; i < 16; i++) {
    const away = Math.round((values[i] - middle) / unit)
    const step = around[away < -reach ? 0 : away > reach ? reach * 2 : away + reach]
    steps[i] = step
    const read = middle + list[step] * unit
    miss += ((read < 0 ? 0 : read > most ? most : read) - values[i]) ** 2
    if (miss >= limit) return miss
  }
  return miss
}

/** For each kind of block and each whole distance from the middle the step that lies nearest */
function listNearest() {
  return kinds.map((list) => Uint8Array.from({ length: reach * 2 + 1 }, (_, i) => {
    const misses = list.map((step) => Math.abs(step - (i - reach)))
    return misses.indexOf(Math.min(...misses))
  }))
}
