import type { PixelLevel } from './pixel-level'

/** Bytes of a block of 4 by 4 pixels for one number */
const blockBytes = 8
/** The number that the chip reads for each of the eight steps from the highest to the lowest value of a block */
const codes = [0, 2, 3, 4, 5, 6, 7, 1]
const values = new Uint8Array(16)

/** Pictures with one or two numbers per pixel as BC4 or BC5 blocks: half or a quarter of the bytes. Each number keeps its highest and lowest value of a block exactly, and eight steps between them */
export function packNumberBlocks({ levels, channels }: { levels: PixelLevel[]; channels: 1 | 2 }): PixelLevel[] {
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

/** One number of the sixteen pixels of a block; pixels beyond the edge repeat the last */
function readBlock({ data, width, height, column, row, channel, channels }: PixelLevel & { column: number; row: number; channel: number; channels: number }) {
  for (let y = 0; y < 4; y++) {
    const line = Math.min(row * 4 + y, height - 1) * width
    for (let x = 0; x < 4; x++) values[y * 4 + x] = data[(line + Math.min(column * 4 + x, width - 1)) * channels + channel]
  }
}

/** Highest value, lowest value, then three bits for each pixel */
function writeHalf({ packed, to }: { packed: Uint8Array; to: number }) {
  let [low, high] = [255, 0]
  for (let i = 0; i < 16; i++) {
    const value = values[i]
    if (value < low) low = value
    if (value > high) high = value
  }
  packed[to] = high
  packed[to + 1] = low
  if (high === low) return
  const share = 7 / (high - low)
  let [first, second] = [0, 0]
  for (let i = 0; i < 8; i++) {
    first += codes[Math.round((high - values[i]) * share)] * 2 ** (i * 3)
    second += codes[Math.round((high - values[i + 8]) * share)] * 2 ** (i * 3)
  }
  for (let byte = 0; byte < 3; byte++) {
    packed[to + 2 + byte] = (first / 2 ** (byte * 8)) & 255
    packed[to + 5 + byte] = (second / 2 ** (byte * 8)) & 255
  }
}
