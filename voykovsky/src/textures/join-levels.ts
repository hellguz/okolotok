import type { PixelLevel } from './pixel-level'

/** All sizes of a picture in one list of bytes, largest first, which a worker can hand over as one piece */
export function joinLevels(levels: PixelLevel[]) {
  const joined = new Uint8Array(levels.reduce((sum, { data }) => sum + data.length, 0))
  let at = 0
  for (const { data } of levels) {
    joined.set(data, at)
    at += data.length
  }
  return joined
}

/** The opposite: every size down to one pixel, without copying. A block of 4 by 4 pixels has 16 bytes in BC5 and BC7, and 8 in BC4; pixelBytes is for pictures that are not packed */
export function splitLevels({ data, width, height, blockBytes = 16, pixelBytes }: PixelLevel & { blockBytes?: number; pixelBytes?: number }): PixelLevel[] {
  const levels: PixelLevel[] = []
  let at = 0
  for (let [wide, tall] = [width, height]; ; [wide, tall] = [Math.max(wide >> 1, 1), Math.max(tall >> 1, 1)]) {
    const length = pixelBytes ? wide * tall * pixelBytes : Math.ceil(wide / 4) * Math.ceil(tall / 4) * blockBytes
    levels.push({ data: data.subarray(at, at + length), width: wide, height: tall })
    at += length
    if (wide === 1 && tall === 1) break
  }
  if (at !== data.length) throw new Error(`A packed picture of ${width} x ${height} pixels has ${data.length} bytes instead of ${at}`)
  return levels
}
