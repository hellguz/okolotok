import type { PixelLevel } from './pixel-level'

/** What the chip reads in the first eleven bits of a block: 4 by 4 steps of one line, twelve of them or eight, or of two lines with four steps each */
const modes = { twelve: 0x251, eight: 0x53, double: 0x442 }
/** How the ends of a line are written: red, green and blue, or these with opacity */
const forms = { colour: 8, opacity: 12 }
/** First bit of the ends, after the mode, the number of parts and the form */
const endsAt = 17
/** Share of the second end in each step, in 64ths, as the chip mixes them, for four, eight and twelve steps, and the number that stands for the step in the block */
const shares4 = [0, 21, 43, 64]
const shares8 = [0, 9, 18, 27, 37, 46, 55, 64]
const shares12 = [0, 5, 11, 17, 23, 28, 36, 41, 47, 53, 59, 64]
const codes12 = [0, 4, 8, 2, 6, 10, 11, 7, 3, 9, 5, 1]
/** The ends of a block with opacity have 192 levels, those of one with two lines 160: three or five groups of so many bits, and the number with which the chip spreads them */
const coarse = { opacity: createCoarseEnds({ groups: 3, bits: 6, factor: 5 }), double: createCoarseEnds({ groups: 5, bits: 5, factor: 6 }) }
/** The eight and seven bits in which the chip hides five numbers from 0 to 2 or three from 0 to 4, by these numbers */
const hidden = { threes: listHiddenThrees(), fives: listHiddenFives() }
/** Squared miss of a block, summed over its pixels and numbers, from which two lines are tried in place of one */
const fineMiss = 500
const pixels = new Uint8Array(64)
const pixelWords = new Uint32Array(pixels.buffer)
const words = new Uint32Array(4)
/** The line that is being tried: both ends with four numbers each, the step of every pixel, and how far off it stays */
const line = { from: new Float64Array(4), to: new Float64Array(4), steps: new Uint8Array(16), miss: 0 }
const best = { from: new Float64Array(4), to: new Float64Array(4), steps: new Uint8Array(16), miss: 0 }
/** The best block with two lines: ends, steps of the three numbers that share a line and of the one with its own, and which that is */
const double = { from: new Float64Array(4), to: new Float64Array(4), steps: new Uint8Array(16), own: new Uint8Array(16), channel: 0, miss: 0 }

/** Steps of the two lines that are being tried */
const tried = { steps: new Uint8Array(16), own: new Uint8Array(16) }
/** The plain bits of up to five numbers that are written together */
const group = new Uint8Array(5)
/** How many of the eight hidden bits follow each of the five numbers, and of the seven each of three */
const threeParts = [2, 2, 1, 2, 1]
const fiveParts = [3, 2, 2]

/** For each of the 256 numbers the level nearest to it, and the number that the chip reads for it */
interface CoarseEnds { level: Uint8Array; value: Uint8Array }

/** Pictures with four numbers per pixel as ASTC blocks of 4 by 4 pixels, which phones read where others read BC7: a quarter of the bytes. One colour is kept exactly. Any other block keeps two ends and steps between them, twelve where it is opaque and eight where not. Where that misses an opaque block by more than the eye forgives, one of the three colours gets steps of its own, as the edges of three surfaces that meet need */
export function packAstcBlocks(levels: PixelLevel[]): PixelLevel[] {
  return levels.map(packLevel)
}

function packLevel({ data, width, height }: PixelLevel): PixelLevel {
  const [across, down] = [Math.ceil(width / 4), Math.ceil(height / 4)]
  const packed = new Uint32Array(across * down * 4)
  let lastEven = -1
  for (let row = 0; row < down; row++) {
    for (let column = 0; column < across; column++) {
      const isEven = readBlock({ data, width, height, column, row })
      // most blocks of a drawing repeat the colour of the one before
      if (!isEven || pixelWords[0] !== lastEven) {
        words.fill(0)
        if (isEven) packEven()
        else packMixed()
      }
      lastEven = isEven ? pixelWords[0] : -1
      packed.set(words, (row * across + column) * 4)
    }
  }
  return { data: new Uint8Array(packed.buffer), width, height }
}

/** The sixteen pixels of a block; pixels beyond the edge repeat the last. True if all have one colour */
function readBlock({ data, width, height, column, row }: PixelLevel & { column: number; row: number }) {
  for (let y = 0; y < 4; y++) {
    const start = Math.min(row * 4 + y, height - 1) * width
    for (let x = 0; x < 4; x++) {
      const from = (start + Math.min(column * 4 + x, width - 1)) * 4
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

/** A block of one colour, which chips know as such: a mark, then the colour with 16 bits a number */
function packEven() {
  words[0] = 0xfffffdfc
  words[1] = 0xffffffff
  words[2] = (pixels[0] | pixels[1] << 16) * 257
  words[3] = (pixels[2] | pixels[3] << 16) * 257
}

/** A block of several colours: the line through the corners of the box around them, then once more the line that lies best under the steps found */
function packMixed() {
  const isOpaque = findOpaque()
  const shares = isOpaque ? shares12 : shares8
  const ends = isOpaque ? undefined : coarse.opacity
  const channels = isOpaque ? 3 : 4
  findCorners()
  roundEnds({ ends, channels })
  takeSteps({ shares, channels })
  keepLine()
  for (let round = 0; round < 2 && best.miss > 0; round++) {
    if (!fitEnds({ shares, channels })) break
    roundEnds({ ends, channels })
    takeSteps({ shares, channels })
    if (line.miss >= best.miss) break
    keepLine()
  }
  if (isOpaque && best.miss > fineMiss && packDouble()) return
  // the chip takes ends whose second is the darker one for another way of writing them
  const isTurned = best.to[0] + best.to[1] + best.to[2] < best.from[0] + best.from[1] + best.from[2]
  if (isOpaque) writeOpaque(isTurned)
  else writeOpacity(isTurned)
}

function findOpaque() {
  for (let i = 3; i < 64; i += 4) if (pixels[i] !== 255) return false
  return true
}

/** The ends are the corners of the box around all colours; a number that falls where the widest one rises runs the other way along the line */
function findCorners() {
  const { from, to } = line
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
  const middle = (from[main] + to[main]) / 2
  for (let channel = 0; channel < 4; channel++) {
    if (channel === main || from[channel] === to[channel]) continue
    let together = 0
    for (let i = 0; i < 64; i += 4) together += (pixels[i + main] - middle) * (pixels[i + channel] - (from[channel] + to[channel]) / 2)
    if (together < 0) [from[channel], to[channel]] = [to[channel], from[channel]]
  }
}

/** Numbers that the block can hold, as the chip reads them */
function roundEnds({ ends, channels }: { ends: CoarseEnds | undefined; channels: number }) {
  for (let channel = 0; channel < channels; channel++) {
    const [from, to] = [clampByte(line.from[channel]), clampByte(line.to[channel])]
    line.from[channel] = ends ? ends.value[from] : from
    line.to[channel] = ends ? ends.value[to] : to
  }
}

function clampByte(number: number) {
  return number < 0 ? 0 : number > 255 ? 255 : Math.round(number)
}

/** Each pixel takes the step nearest to it on the line */
function takeSteps({ shares, channels }: { shares: number[]; channels: number }) {
  const { from, to, steps } = line
  const last = shares.length - 1
  let length = 0
  for (let channel = 0; channel < channels; channel++) length += (to[channel] - from[channel]) ** 2
  const share = length > 0 ? last / length : 0
  line.miss = 0
  for (let i = 0; i < 16; i++) {
    let along = 0
    for (let channel = 0; channel < channels; channel++) along += (pixels[i * 4 + channel] - from[channel]) * (to[channel] - from[channel])
    const step = Math.round(along * share)
    steps[i] = step < 0 ? 0 : step > last ? last : step
    const part = shares[steps[i]] / 64
    for (let channel = 0; channel < channels; channel++) line.miss += (pixels[i * 4 + channel] - from[channel] - (to[channel] - from[channel]) * part) ** 2
  }
}

function keepLine() {
  best.from.set(line.from)
  best.to.set(line.to)
  best.steps.set(line.steps)
  best.miss = line.miss
}

/** Ends with the least squared miss for the steps that the pixels have; false where all have the same step */
function fitEnds({ shares, channels }: { shares: number[]; channels: number }) {
  let [near, both, far] = [0, 0, 0]
  for (let i = 0; i < 16; i++) {
    const part = shares[best.steps[i]] / 64
    near += (1 - part) ** 2
    both += part * (1 - part)
    far += part ** 2
  }
  const size = near * far - both ** 2
  if (size < 1e-6) return false
  for (let channel = 0; channel < channels; channel++) {
    let [first, second] = [0, 0]
    for (let i = 0; i < 16; i++) {
      const part = shares[best.steps[i]] / 64
      first += (1 - part) * pixels[i * 4 + channel]
      second += part * pixels[i * 4 + channel]
    }
    line.from[channel] = (first * far - second * both) / size
    line.to[channel] = (second * near - first * both) / size
  }
  return true
}

/** Tries each colour with steps of its own beside the two others; false where that is no better */
function packDouble() {
  double.miss = best.miss
  let isBetter = false
  for (let own = 0; own < 3; own++) {
    findCorners()
    // the two that stay together say which way their line runs
    const [one, other] = [(own + 1) % 3, (own + 2) % 3]
    turnTogether({ one, other })
    roundEnds({ ends: coarse.double, channels: 3 })
    const miss = tryDouble({ own, one, other })
    if (miss >= double.miss) continue
    isBetter = true
    double.miss = miss
    double.channel = own
    double.from.set(line.from)
    double.to.set(line.to)
    double.steps.set(tried.steps)
    double.own.set(tried.own)
  }
  if (isBetter) writeDouble()
  return isBetter
}

function turnTogether({ one, other }: { one: number; other: number }) {
  const { from, to } = line
  const [middle, otherMiddle] = [(from[one] + to[one]) / 2, (from[other] + to[other]) / 2]
  let together = 0
  for (let i = 0; i < 64; i += 4) together += (pixels[i + one] - middle) * (pixels[i + other] - otherMiddle)
  if (together * (to[one] - from[one]) * (to[other] - from[other]) < 0) [from[other], to[other]] = [to[other], from[other]]
}

/** The squared miss of four steps for two colours together and four for the third */
function tryDouble({ own, one, other }: { own: number; one: number; other: number }) {
  const { from, to } = line
  const [wide, tall, deep] = [to[one] - from[one], to[other] - from[other], to[own] - from[own]]
  const share = wide || tall ? 3 / (wide ** 2 + tall ** 2) : 0
  const ownShare = deep ? 3 / deep : 0
  let miss = 0
  for (let i = 0; i < 16; i++) {
    const [first, second, third] = [pixels[i * 4 + one] - from[one], pixels[i * 4 + other] - from[other], pixels[i * 4 + own] - from[own]]
    const step = Math.min(Math.max(Math.round((first * wide + second * tall) * share), 0), 3)
    const ownStep = Math.min(Math.max(Math.round(third * ownShare), 0), 3)
    tried.steps[i] = step
    tried.own[i] = ownStep
    miss += (first - wide * shares4[step] / 64) ** 2 + (second - tall * shares4[step] / 64) ** 2 + (third - deep * shares4[ownStep] / 64) ** 2
  }
  return miss
}

/** Ends of eight bits and twelve steps */
function writeOpaque(isTurned: boolean) {
  const [from, to] = isTurned ? [best.to, best.from] : [best.from, best.to]
  write({ value: modes.twelve, bits: 11, at: 0 })
  write({ value: forms.colour, bits: 4, at: 13 })
  for (let channel = 0; channel < 3; channel++) {
    write({ value: from[channel], bits: 8, at: endsAt + channel * 16 })
    write({ value: to[channel], bits: 8, at: endsAt + channel * 16 + 8 })
  }
  let at = 0
  for (let first = 0; first < 16; first += 5) {
    let [key, scale] = [0, 1]
    for (let i = 0; i < 5; i++) {
      const code = first + i < 16 ? codes12[isTurned ? 11 - best.steps[first + i] : best.steps[first + i]] : 0
      group[i] = code & 3
      key += (code >> 2) * scale
      scale *= 3
    }
    at = writeThrees({ key, bits: 2, count: Math.min(16 - first, 5), at, isFromEnd: true })
  }
}

/** Ends of 192 levels with opacity, and eight steps */
function writeOpacity(isTurned: boolean) {
  const [from, to] = isTurned ? [best.to, best.from] : [best.from, best.to]
  write({ value: modes.eight, bits: 11, at: 0 })
  write({ value: forms.opacity, bits: 4, at: 13 })
  let at = endsAt
  for (let first = 0; first < 8; first += 5) {
    let [key, scale] = [0, 1]
    for (let i = 0; i < 5; i++) {
      const level = first + i < 8 ? coarse.opacity.level[((first + i) % 2 ? to : from)[(first + i) >> 1]] : 0
      group[i] = level & 63
      key += (level >> 6) * scale
      scale *= 3
    }
    at = writeThrees({ key, bits: 6, count: Math.min(8 - first, 5), at, isFromEnd: false })
  }
  for (let i = 0; i < 16; i++) writeFromEnd({ value: isTurned ? 7 - best.steps[i] : best.steps[i], bits: 3, at: i * 3 })
}

/** Ends of 160 levels and four steps twice, those of each pixel side by side */
function writeDouble() {
  const isTurned = double.to[0] + double.to[1] + double.to[2] < double.from[0] + double.from[1] + double.from[2]
  const [from, to] = isTurned ? [double.to, double.from] : [double.from, double.to]
  write({ value: modes.double, bits: 11, at: 0 })
  write({ value: forms.colour, bits: 4, at: 13 })
  let at = endsAt
  for (let first = 0; first < 6; first += 3) {
    let [key, scale] = [0, 1]
    for (let i = 0; i < 3; i++) {
      const level = coarse.double.level[((first + i) % 2 ? to : from)[(first + i) >> 1]]
      group[i] = level & 31
      key += (level >> 5) * scale
      scale *= 5
    }
    at = writeFives({ key, bits: 5, at })
  }
  write({ value: double.channel, bits: 2, at: 62 })
  for (let i = 0; i < 16; i++) {
    writeFromEnd({ value: isTurned ? 3 - double.steps[i] : double.steps[i], bits: 2, at: i * 4 })
    writeFromEnd({ value: isTurned ? 3 - double.own[i] : double.own[i], bits: 2, at: i * 4 + 2 })
  }
}

/** Up to five numbers, each with its plain bits and then some of the eight that hide the rest; the place after them */
function writeThrees({ key, bits, count, at, isFromEnd }: { key: number; bits: number; count: number; at: number; isFromEnd: boolean }) {
  let rest = hidden.threes[key]
  for (let i = 0; i < count; i++) {
    const [value, size] = [group[i] | (rest & ((1 << threeParts[i]) - 1)) << bits, bits + threeParts[i]]
    if (isFromEnd) writeFromEnd({ value, bits: size, at })
    else write({ value, bits: size, at })
    rest >>= threeParts[i]
    at += size
  }
  return at
}

/** The same for three numbers and seven bits */
function writeFives({ key, bits, at }: { key: number; bits: number; at: number }) {
  let rest = hidden.fives[key]
  for (let i = 0; i < 3; i++) {
    write({ value: group[i] | (rest & ((1 << fiveParts[i]) - 1)) << bits, bits: bits + fiveParts[i], at })
    rest >>= fiveParts[i]
    at += bits + fiveParts[i]
  }
  return at
}

function write({ value, bits, at }: { value: number; bits: number; at: number }) {
  const [word, shift] = [at >> 5, at & 31]
  words[word] |= value << shift
  if (shift + bits > 32) words[word + 1] |= value >>> (32 - shift)
}

/** Steps are written from the last bit of the block towards the first */
function writeFromEnd({ value, bits, at }: { value: number; bits: number; at: number }) {
  for (let i = 0; i < bits; i++) if ((value >> i) & 1) words[(127 - at - i) >> 5] |= 1 << ((127 - at - i) & 31)
}

/** Levels of a number that are not a power of two: the lowest bit turns all others around, which spreads the levels evenly from both ends */
function createCoarseEnds({ groups, bits, factor }: { groups: number; bits: number; factor: number }): CoarseEnds {
  const read = Array.from({ length: groups << bits }, (_, level) => {
    const [plain, lowest] = [(level >> 1) & ((1 << (bits - 1)) - 1), level & 1 ? 0x1ff : 0]
    // the upper bits stand at the top of nine, and the highest of them once more at the bottom
    const spread = (level >> bits) * factor + (plain << (10 - bits)) + (plain >> (bits - 2))
    return (lowest & 0x80) | ((spread ^ lowest) >> 2)
  })
  const nearest = Array.from({ length: 256 }, (_, number) => {
    const misses = read.map((value) => Math.abs(value - number))
    return misses.indexOf(Math.min(...misses))
  })
  return { level: Uint8Array.from(nearest), value: Uint8Array.from(nearest, (level) => read[level]) }
}

/** What the chip finds in each eight bits, turned around */
function listHiddenThrees() {
  const list = new Uint8Array(243)
  for (let bits = 255; bits >= 0; bits--) list[readThrees(bits)] = bits
  return list
}

/** Five numbers from 0 to 2, the first one counting least */
function readThrees(bits: number) {
  const isHigh = ((bits >> 2) & 7) === 7
  const rest = isHigh ? ((bits >> 5) << 2) | (bits & 3) : bits & 31
  const [fourth, fifth] = isHigh ? [2, 2] : ((bits >> 5) & 3) === 3 ? [bits >> 7, 2] : [(bits >> 5) & 3, bits >> 7]
  const upper = ((fifth * 3) + fourth) * 27
  if ((rest & 3) === 3) return upper + 18 + (rest >> 4) * 3 + (((rest >> 3) & 1) * 2 | ((rest >> 2) & 1 & ~(rest >> 3)))
  if (((rest >> 2) & 3) === 3) return upper + 18 + 6 + (rest & 3)
  return upper + (rest >> 4) * 9 + ((rest >> 2) & 3) * 3 + (((rest >> 1) & 1) * 2 | (rest & 1 & ~(rest >> 1)))
}

function listHiddenFives() {
  const list = new Uint8Array(125)
  for (let bits = 127; bits >= 0; bits--) list[readFives(bits)] = bits
  return list
}

/** Three numbers from 0 to 4, the first one counting least */
function readFives(bits: number) {
  const isHigh = ((bits >> 1) & 3) === 3
  if (isHigh && bits >> 5 === 0) return 24 + ((bits & 1) << 2 | (((bits >> 4) & 1 & ~bits) << 1) | ((bits >> 3) & 1 & ~bits)) * 25
  const third = isHigh ? 4 : bits >> 5
  const rest = isHigh ? (((bits >> 3) & 3) << 3) | ((~(bits >> 5) & 3) << 1) | (bits & 1) : bits & 31
  if ((rest & 7) === 5) return third * 25 + 20 + (rest >> 3)
  return third * 25 + (rest >> 3) * 5 + (rest & 7)
}
