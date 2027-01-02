import type { PixelLevel } from './pixel-level'

/** Share of the second end in each of the sixteen steps between the two ends of a block, in 64ths, as the chip mixes them */
const shares = [0, 4, 9, 13, 17, 21, 26, 30, 34, 38, 43, 47, 51, 55, 60, 64]
/** The step that every pixel of a block of one colour takes */
const evenStep = 7
/** The same for the eight steps of a block with two lines */
const shares8 = [0, 9, 18, 27, 37, 46, 55, 64]
/** And for the four steps of a block with two lines and opacity */
const shares4 = [0, 21, 43, 64]
/** The 64 ways in which a block with two lines is split: a bit for each pixel that belongs to the second line; and the pixel of the second line whose step has a bit less */
const splits = [0xcccc, 0x8888, 0xeeee, 0xecc8, 0xc880, 0xfeec, 0xfec8, 0xec80, 0xc800, 0xffec, 0xfe80, 0xe800, 0xffe8, 0xff00, 0xfff0, 0xf000, 0xf710, 0x008e, 0x7100, 0x08ce, 0x008c, 0x7310, 0x3100, 0x8cce, 0x088c, 0x3110, 0x6666, 0x366c, 0x17e8, 0x0ff0, 0x718e, 0x399c, 0xaaaa, 0xf0f0, 0x5a5a, 0x33cc, 0x3c3c, 0x55aa, 0x9696, 0xa55a, 0x73ce, 0x13c8, 0x324c, 0x3bdc, 0x6996, 0xc33c, 0x9966, 0x0660, 0x0272, 0x04e4, 0x4e40, 0x2720, 0xc936, 0x936c, 0x39c6, 0x639c, 0x9336, 0x9cc6, 0x817e, 0xe718, 0xccf0, 0x0fcc, 0x7744, 0xee22]
const anchors = [15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 2, 8, 2, 2, 8, 8, 15, 2, 8, 2, 2, 8, 8, 2, 2, 15, 15, 6, 8, 2, 8, 15, 15, 2, 8, 2, 2, 2, 15, 15, 6, 6, 2, 6, 8, 15, 15, 2, 2, 15, 15, 15, 15, 15, 2, 2, 15]
/** Squared miss of a block, summed over its pixels and numbers, from which two lines are tried in place of one: about three of 255 for each number. Trying it for every block gains next to nothing and takes five times as long */
const fineMiss = 500
const pixels = new Uint8Array(64)
const pixelWords = new Uint32Array(pixels.buffer)
const steps = new Uint8Array(16)
const ends = { from: new Uint8Array(4), to: new Uint8Array(4) }
const words = new Uint32Array(4)
/** A block with two lines: the two ends of the first and of the second line, four numbers each, the steps of all pixels, and the bit that is written next */
/** The splits that are tried for a block, best guess first, and the spread of each */
const tried = new Uint8Array(3)
const spreads = new Float64Array(3)
const pair = { ends: new Uint8Array(16), steps: new Uint8Array(16), bit: 0 }
const even: { tables?: EvenTables } = {}

/** For each of the 256 numbers the two ends, seven bits each, that give it at the even step, and how far off it stays: with the last bit of the first end 0 and of the second 1, and the other way round */
interface EvenTables { low: Uint8Array; high: Uint8Array; miss: Uint8Array }

/** Pictures with four numbers per pixel as BC7 blocks: a quarter of the bytes. A block keeps two ends of eight bits and sixteen steps between them (mode 6), which holds one colour exactly and the edge between two colours nearly so. Where that misses a block by more than the eye forgives, the block is split in two parts with a line each (modes 1 and 7), as bricks with their joints need, or three paints that meet */
export function packColourBlocks(levels: PixelLevel[]): PixelLevel[] {
  return levels.map(packLevel)
}

function packLevel({ data, width, height }: PixelLevel): PixelLevel {
  const [across, down] = [Math.ceil(width / 4), Math.ceil(height / 4)]
  const packed = new Uint32Array(across * down * 4)
  // whole pixels at once, where the memory lies so that they can be read like that
  const whole = data.byteOffset % 4 === 0 ? new Uint32Array(data.buffer, data.byteOffset, data.length >> 2) : undefined
  let lastEven = -1
  for (let row = 0; row < down; row++) {
    for (let column = 0; column < across; column++) {
      const isEven = whole && column * 4 + 4 <= width && row * 4 + 4 <= height ? readEven({ whole, at: row * 4 * width + column * 4, width }) : readBlock({ data, width, height, column, row })
      // most blocks of a drawing repeat the colour of the one before
      if (!isEven || pixelWords[0] !== lastEven) {
        if (isEven) packEven()
        else packMixed()
      }
      lastEven = isEven ? pixelWords[0] : -1
      packed.set(words, (row * across + column) * 4)
    }
  }
  return { data: new Uint8Array(packed.buffer), width, height }
}

/** A block inside the picture: true if its sixteen pixels have one colour, which is then the first of the block; else the block is read in full */
function readEven({ whole, at, width }: { whole: Uint32Array; at: number; width: number }) {
  const first = whole[at]
  for (let y = 0; y < 4; y++) {
    const line = at + y * width
    if (whole[line] === first && whole[line + 1] === first && whole[line + 2] === first && whole[line + 3] === first) continue
    for (let row = 0; row < 4; row++) pixelWords.set(whole.subarray(at + row * width, at + row * width + 4), row * 4)
    return false
  }
  pixelWords[0] = first
  return true
}

/** The sixteen pixels of a block at the edge; pixels beyond it repeat the last. True if all have one colour */
function readBlock({ data, width, height, column, row }: PixelLevel & { column: number; row: number }) {
  for (let y = 0; y < 4; y++) {
    const line = Math.min(row * 4 + y, height - 1) * width
    for (let x = 0; x < 4; x++) {
      const from = (line + Math.min(column * 4 + x, width - 1)) * 4
      const to = (y * 4 + x) * 4
      pixels[to] = data[from]
      pixels[to + 1] = data[from + 1]
      pixels[to + 2] = data[from + 2]
      pixels[to + 3] = data[from + 3]
    }
  }
  const first = pixelWords[0]
  for (let i = 1; i < 16; i++) if (pixelWords[i] !== first) return false
  return true
}

/** A block of one colour: ends one apart around it, whose mix at the even step is the colour itself */
function packEven() {
  const { low, high, miss } = (even.tables ??= createEvenTables())
  // only 255 misses with the first order of the last bits and only 0 with the second
  const order = miss[pixels[0]] + miss[pixels[1]] + miss[pixels[2]] + miss[pixels[3]] <= miss[256 + pixels[0]] + miss[256 + pixels[1]] + miss[256 + pixels[2]] + miss[256 + pixels[3]] ? 0 : 1
  for (let channel = 0; channel < 4; channel++) {
    ends.from[channel] = low[order * 256 + pixels[channel]] * 2 + order
    ends.to[channel] = high[order * 256 + pixels[channel]] * 2 + 1 - order
  }
  steps.fill(evenStep)
  writeBlock()
}

/** A block of several colours: the ends are the corners of the box around them, and each pixel takes the step nearest to it on the line between the two */
function packMixed() {
  const { from, to } = ends
  let [widest, main] = [-1, 0]
  for (let channel = 0; channel < 4; channel++) {
    let [low, high] = [255, 0]
    for (let i = channel; i < 64; i += 4) {
      if (pixels[i] < low) low = pixels[i]
      if (pixels[i] > high) high = pixels[i]
    }
    from[channel] = low
    to[channel] = high
    if (high - low > widest) [widest, main] = [high - low, channel]
  }
  // a number that falls where the widest one rises runs the other way along the line
  const middle = (from[main] + to[main]) / 2
  for (let channel = 0; channel < 4; channel++) {
    if (channel === main || from[channel] === to[channel]) continue
    let together = 0
    for (let i = 0; i < 64; i += 4) together += (pixels[i + main] - middle) * (pixels[i + channel] - (from[channel] + to[channel]) / 2)
    if (together < 0) [from[channel], to[channel]] = [to[channel], from[channel]]
  }
  roundEnd(from)
  roundEnd(to)
  let length = 0
  for (let channel = 0; channel < 4; channel++) length += (to[channel] - from[channel]) ** 2
  const share = length > 0 ? 15 / length : 0
  for (let i = 0; i < 16; i++) {
    let along = 0
    for (let channel = 0; channel < 4; channel++) along += (pixels[i * 4 + channel] - from[channel]) * (to[channel] - from[channel])
    const step = Math.round(along * share)
    steps[i] = step < 0 ? 0 : step > 15 ? 15 : step
  }
  const channels = isOpaque() ? 3 : 4
  const miss = measureLine(channels)
  if (miss > fineMiss && packSplit({ miss, channels })) return
  writeBlock()
}

function isOpaque() {
  for (let i = 3; i < 64; i += 4) if (pixels[i] !== 255) return false
  return true
}

/** Squared miss of the numbers that the line and the steps stand for */
function measureLine(channels: number) {
  const { from, to } = ends
  let miss = 0
  for (let i = 0; i < 16; i++) {
    const share = shares[steps[i]]
    for (let channel = 0; channel < channels; channel++) miss += ((((64 - share) * from[channel] + share * to[channel] + 32) >> 6) - pixels[i * 4 + channel]) ** 2
  }
  return miss
}

/** Two lines for the split whose two parts are each most of one colour: of three numbers with eight steps for an opaque block (mode 1), of four numbers with four steps for others (mode 7). False if that misses the pixels no less than one line did */
function packSplit({ miss, channels }: { miss: number; channels: number }) {
  findSplits(channels)
  let [best, least] = [-1, miss]
  for (const split of tried) {
    const own = fitPart({ mask: splits[split], part: 0, channels }) + fitPart({ mask: splits[split], part: 1, channels })
    if (own < least) [best, least] = [split, own]
  }
  if (best < 0) return false
  // the ends and steps of the last fit are those of another split
  if (best !== tried[tried.length - 1]) fitPart({ mask: splits[best], part: 0, channels }) + fitPart({ mask: splits[best], part: 1, channels })
  writeSplit({ split: best, channels })
  return true
}

/** The splits with the least spread of the numbers inside their two parts, into tried */
function findSplits(channels: number) {
  const sums = [0, 0, 0, 0]
  let squares = 0
  for (let i = 0; i < 64; i += 4) {
    for (let channel = 0; channel < channels; channel++) {
      sums[channel] += pixels[i + channel]
      squares += pixels[i + channel] ** 2
    }
  }
  spreads.fill(Infinity)
  for (let split = 0; split < 64; split++) {
    const part = [0, 0, 0, 0]
    let [own, count] = [0, 0]
    for (let i = 1, mask = splits[split] >> 1; mask > 0; i++, mask >>= 1) {
      if ((mask & 1) === 0) continue
      for (let channel = 0; channel < channels; channel++) {
        part[channel] += pixels[i * 4 + channel]
        own += pixels[i * 4 + channel] ** 2
      }
      count++
    }
    let spread = squares
    for (let channel = 0; channel < channels; channel++) spread -= part[channel] ** 2 / count + (sums[channel] - part[channel]) ** 2 / (16 - count)
    let place = tried.length
    while (place > 0 && spread < spreads[place - 1]) place--
    for (let i = tried.length - 1; i > place; i--) [tried[i], spreads[i]] = [tried[i - 1], spreads[i - 1]]
    if (place < tried.length) [tried[place], spreads[place]] = [split, spread]
  }
}

/** Ends and steps of one part of a split block, found as for a whole block; returns its squared miss */
function fitPart({ mask, part, channels }: { mask: number; part: number; channels: number }) {
  const [from, to] = [part * 8, part * 8 + 4]
  const { ends: line, steps: own } = pair
  const mixes = channels === 3 ? shares8 : shares4
  let [widest, main] = [-1, 0]
  for (let channel = 0; channel < channels; channel++) {
    let [low, high] = [255, 0]
    for (let i = 0; i < 16; i++) {
      if (((mask >> i) & 1) !== part) continue
      const value = pixels[i * 4 + channel]
      if (value < low) low = value
      if (value > high) high = value
    }
    line[from + channel] = low
    line[to + channel] = high
    if (high - low > widest) [widest, main] = [high - low, channel]
  }
  const middle = (line[from + main] + line[to + main]) / 2
  for (let channel = 0; channel < channels; channel++) {
    if (channel === main || line[from + channel] === line[to + channel]) continue
    let together = 0
    for (let i = 0; i < 16; i++) if (((mask >> i) & 1) === part) together += (pixels[i * 4 + main] - middle) * (pixels[i * 4 + channel] - (line[from + channel] + line[to + channel]) / 2)
    if (together < 0) [line[from + channel], line[to + channel]] = [line[to + channel], line[from + channel]]
  }
  if (channels === 3) roundTogether(from)
  else [from, to].forEach(roundAlone)
  let length = 0
  for (let channel = 0; channel < channels; channel++) length += (line[to + channel] - line[from + channel]) ** 2
  const share = length > 0 ? (mixes.length - 1) / length : 0
  let miss = 0
  for (let i = 0; i < 16; i++) {
    if (((mask >> i) & 1) !== part) continue
    let along = 0
    for (let channel = 0; channel < channels; channel++) along += (pixels[i * 4 + channel] - line[from + channel]) * (line[to + channel] - line[from + channel])
    const step = Math.min(Math.max(Math.round(along * share), 0), mixes.length - 1)
    own[i] = step
    for (let channel = 0; channel < channels; channel++) miss += ((((64 - mixes[step]) * line[from + channel] + mixes[step] * line[to + channel] + 32) >> 6) - pixels[i * 4 + channel]) ** 2
  }
  return miss
}

/** Red, green and blue of the two ends of a part as the chip reads them back in mode 1: seven bits, of which the last is the same for all six numbers; the one that moves them less */
function roundTogether(at: number) {
  const line = pair.ends
  let [best, least] = [0, Infinity]
  for (let last = 0; last < 2; last++) {
    let miss = 0
    for (let i = at; i < at + 8; i++) if ((i & 3) < 3) miss += (widen({ value: shorten({ value: line[i], bits: 7, last }), bits: 7 }) - line[i]) ** 2
    if (miss < least) [best, least] = [last, miss]
  }
  for (let i = at; i < at + 8; i++) if ((i & 3) < 3) line[i] = widen({ value: shorten({ value: line[i], bits: 7, last: best }), bits: 7 })
}

/** The four numbers of one end as the chip reads them back in mode 7: six bits, of which the last is the same for the four */
function roundAlone(at: number) {
  const line = pair.ends
  let [best, least] = [0, Infinity]
  for (let last = 0; last < 2; last++) {
    let miss = 0
    for (let i = at; i < at + 4; i++) miss += (widen({ value: shorten({ value: line[i], bits: 6, last }), bits: 6 }) - line[i]) ** 2
    if (miss < least) [best, least] = [last, miss]
  }
  for (let i = at; i < at + 4; i++) line[i] = widen({ value: shorten({ value: line[i], bits: 6, last: best }), bits: 6 })
}

/** The nearest number of so many bits with the given last bit */
function shorten({ value, bits, last }: { value: number; bits: number; last: number }) {
  const most = 2 ** bits - 1
  return Math.min(Math.max(Math.round(((value * most) / 255 - last) / 2), 0), most >> 1) * 2 + last
}

/** A number of six or seven bits as the eight that the chip makes of it */
function widen({ value, bits }: { value: number; bits: number }) {
  return (value << (8 - bits)) | (value >> (2 * bits - 8))
}

/** Mode and split; the four ends for red, then green, then blue, and alpha in mode 7, without their last bits; those bits, one for each part in mode 1 and one for each end in mode 7; then the step of each pixel, with a bit less for the first of each part, whose step has to lie in the lower half */
function writeSplit({ split, channels }: { split: number; channels: number }) {
  const { ends: line, steps: own } = pair
  const mask = splits[split]
  const [stepBits, endBits] = channels === 3 ? [3, 7] : [2, 6]
  for (let part = 0; part < 2; part++) {
    if (own[part === 0 ? 0 : anchors[split]] < 2 ** (stepBits - 1)) continue
    for (let channel = 0; channel < 4; channel++) [line[part * 8 + channel], line[part * 8 + 4 + channel]] = [line[part * 8 + 4 + channel], line[part * 8 + channel]]
    for (let i = 0; i < 16; i++) if (((mask >> i) & 1) === part) own[i] = 2 ** stepBits - 1 - own[i]
  }
  words.fill(0)
  pair.bit = 0
  put({ value: channels === 3 ? 2 : 128, bits: channels === 3 ? 2 : 8 })
  put({ value: split, bits: 6 })
  for (let channel = 0; channel < channels; channel++) for (let end = 0; end < 16; end += 4) put({ value: line[end + channel] >> (9 - endBits), bits: endBits - 1 })
  for (let end = 0; end < 16; end += channels === 3 ? 8 : 4) put({ value: (line[end] >> (8 - endBits)) & 1, bits: 1 })
  for (let i = 0; i < 16; i++) put({ value: own[i], bits: i === 0 || i === anchors[split] ? stepBits - 1 : stepBits })
}

/** Adds bits to the block, lowest first */
function put({ value, bits }: { value: number; bits: number }) {
  const [word, shift] = [pair.bit >> 5, pair.bit & 31]
  words[word] |= (value << shift) >>> 0
  if (shift + bits > 32) words[word + 1] |= value >>> (32 - shift)
  pair.bit += bits
}

/** The four numbers of an end share their last bit: the one that moves fewer of them */
function roundEnd(end: Uint8Array) {
  const odd = (end[0] & 1) + (end[1] & 1) + (end[2] & 1) + (end[3] & 1)
  for (let channel = 0; channel < 4; channel++) {
    if (odd >= 2) end[channel] |= 1
    else end[channel] &= 254
  }
}

/** Mode, the ends in seven bits, their shared last bits, then four bits of step for each pixel, three for the first: so its step has to lie in the lower half, and the ends change places if it does not */
function writeBlock() {
  const isTurned = steps[0] > 7
  const [from, to] = isTurned ? [ends.to, ends.from] : [ends.from, ends.to]
  if (isTurned) for (let i = 0; i < 16; i++) steps[i] = 15 - steps[i]
  const [red, redTo, green, greenTo, blue, blueTo, alpha, alphaTo] = [from[0] >> 1, to[0] >> 1, from[1] >> 1, to[1] >> 1, from[2] >> 1, to[2] >> 1, from[3] >> 1, to[3] >> 1]
  words[0] = (64 | (red << 7) | (redTo << 14) | (green << 21) | ((greenTo & 15) << 28)) >>> 0
  words[1] = ((greenTo >> 4) | (blue << 3) | (blueTo << 10) | (alpha << 17) | (alphaTo << 24) | ((from[0] & 1) << 31)) >>> 0
  let [third, fourth] = [(to[0] & 1) | (steps[0] << 1), 0]
  for (let i = 1; i < 8; i++) third |= steps[i] << (i * 4)
  for (let i = 8; i < 16; i++) fourth |= steps[i] << ((i - 8) * 4)
  words[2] = third >>> 0
  words[3] = fourth >>> 0
}

function createEvenTables(): EvenTables {
  const tables = { low: new Uint8Array(512), high: new Uint8Array(512), miss: new Uint8Array(512).fill(255) }
  for (let order = 0; order < 2; order++) {
    for (let low = 0; low < 128; low++) {
      for (let high = Math.max(low - 2, 0); high < Math.min(low + 3, 128); high++) {
        const mixed = ((64 - shares[evenStep]) * (low * 2 + order) + shares[evenStep] * (high * 2 + 1 - order) + 32) >> 6
        for (let value = Math.max(mixed - 2, 0); value <= Math.min(mixed + 2, 255); value++) {
          const at = order * 256 + value
          if (Math.abs(mixed - value) >= tables.miss[at]) continue
          tables.low[at] = low
          tables.high[at] = high
          tables.miss[at] = Math.abs(mixed - value)
        }
      }
    }
  }
  return tables
}
