import { MathUtils } from 'three/webgpu'
import { createRandom } from '../geometry/create-random'
import type { Foliage } from '../trees/find-foliage'
import type { TreeSpecies } from '../trees/tree-species'
import { drawBlossom } from './draw-blossom'

type Random = () => number

/** length is that of a grown leaf in pixels, size and share are those of the leaves now, 0-1 */
interface Brush { context: OffscreenCanvasRenderingContext2D; species: TreeSpecies; random: Random; length: number; foliage: Foliage }

export interface LeafPicture { species: TreeSpecies; kind: 'spray' | 'clump'; foliage: Foliage }

/** One size of a leaf picture, four bytes per pixel */
export interface LeafLevel { data: Uint8Array<ArrayBuffer>; width: number; height: number }

/** Pixels per side of a leaf picture */
export const leafPictureSize = 1024
const size = leafPictureSize
/** Leaves are cut out where the opacity falls below this */
export const leafAlphaTest = 0.42
/** Cover each smaller mipmap keeps of the one before; below 1 lets sky through distant crowns */
const coverKept = 0.97
/** Tufts of leaves in one clump; the gaps between them keep distant crowns ragged */
const tufts = 17
/** Leaf area drawn on a clump against the area of the texture; overlaps make the visible cover smaller */
const clumpCover = 0.75
/** Right half of a maple leaf from the stalk to the tip: broad lobes with a few pointed teeth */
const palmateHalf = [[0.03, 0.14], [0.2, 0.04], [0.24, 0.12], [0.4, 0.13], [0.33, 0.25], [0.54, 0.42], [0.42, 0.46], [0.44, 0.62], [0.32, 0.56], [0.2, 0.55], [0.22, 0.74], [0.12, 0.76], [0, 1]]
/** Clusters of flowers on a spray, and on a clump, which shows four times the area with fewer, or no leaf would be seen */
const clusters = { raceme: { spray: 10, clump: 38 }, corymb: { spray: 5, clump: 14 } }
/** Part of a picture in which whole clusters of flowers stay, inside the boxes of trees/leaf-boxes.ts */
const flowerRoom = { from: 0.06, to: 0.92 }
/** Colour of twigs between flowers: a dark leaf, as green means petals there */
const twigUnderFlowers = 'rgb(62 0 128)'
/** Average area of a drawn leaf against its length squared */
const leafFill: Record<TreeSpecies['leafShape'], number> = { heart: 0.36, palmate: 0.36, oval: 0.3, pinnate: 0.22, triangle: 0.36, needle: 1 }

/** Draws the leaves of a season in all sizes from the full one to a single pixel; needs no page, so it also runs in a worker */
export function drawLeafPicture(picture: LeafPicture): LeafLevel[] {
  const pixels = drawLeaves(picture)
  const levels = createMipmaps({ pixels, isBlooming: picture.foliage.blossom !== undefined })
  if (picture.foliage.blossom) spreadColours(levels)
  return levels
}

function drawLeaves({ species, kind, foliage }: LeafPicture) {
  const context = new OffscreenCanvas(size, size).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('2D canvas is not available')
  const random = createRandom(species.leafShape.length * 97 + species.leafCount)
  const spread = kind === 'spray' ? 1 : 2
  const brush = { context, species, random, length: (species.leafLength / (species.leafSize * spread)) * size, foliage }
  context.lineCap = 'round'
  if (species.leafShape === 'needle') drawNeedles(brush, spread)
  else if (kind === 'spray') drawSpray(brush)
  else drawClump(brush)
  return fillGaps(context.getImageData(0, 0, size, size))
}

function drawSpray(brush: Brush) {
  const { context, species, random, length, foliage } = brush
  const shoots = 5
  const perShoot = Math.ceil(species.leafCount / shoots)
  const stems = Array.from({ length: shoots }, (_, i) => {
    const t = i / (shoots - 1)
    const side = i % 2 ? 1 : -1
    const from = [size * (0.5 + Math.sin(t * 4) * 0.02), size * (0.06 + t * 0.56)]
    const angle = i === shoots - 1 ? 0 : side * (0.95 - t * 0.35 + random() * 0.2)
    const reach = size * (i === shoots - 1 ? 0.27 : 0.37 - Math.abs(t - 0.35) * 0.16)
    return { from, angle, reach }
  })
  context.strokeStyle = foliage.blossom ? twigUnderFlowers : 'rgb(150 255 128)'
  context.lineWidth = size * 0.007
  if (foliage.bare === 0) line(context, [size * 0.5, 0], [size * 0.5, size * 0.66])
  context.lineWidth = size * 0.0045
  for (const { from, angle, reach } of foliage.bare === 0 ? stems : []) line(context, from, [from[0] + Math.sin(angle) * reach, from[1] + Math.cos(angle) * reach])
  for (let i = 0; i < shoots * perShoot; i++) {
    const { from, angle, reach } = stems[i % shoots]
    const t = (Math.floor(i / shoots) + 0.4 + random() * 0.6) / perShoot
    const side = Math.floor(i / shoots) % 2 ? 1 : -1
    // leaves in neat rows would look like feathers
    const turn = angle + side * (0.1 + random() * 1.7)
    const grown = length * (0.62 + random() * 0.45) * foliage.size
    const at = [from[0] + Math.sin(angle) * reach * t + (random() - 0.5) * length * 0.5, from[1] + Math.cos(angle) * reach * t + (random() - 0.5) * length * 0.5]
    if (isGone({ i, share: foliage.share })) continue
    // leaves drawn first lie behind and are darker
    drawLeaf({ ...brush, at: keepInside({ at, angle: turn, length: grown }), angle: turn, length: grown, tone: 95 + (i / (shoots * perShoot)) * 70 + random() * 65 })
  }
  drawFlowers({ brush, count: species.flowers ? clusters[species.flowers.kind].spray : 0, spread: 1, place: (i) => {
    const { from, angle, reach } = stems[i % shoots]
    const t = i < shoots ? 0.72 + random() * 0.2 : 0.2 + random() * 0.35
    return { at: [from[0] + Math.sin(angle) * reach * t, from[1] + Math.cos(angle) * reach * t], angle: angle + (random() - 0.5) * 1.2 }
  } })
}

/** Clusters of flowers over the leaves, each with a leaf or two before it; place tells where a cluster grows */
function drawFlowers({ brush, count, spread, place }: { brush: Brush; count: number; spread: number; place: (i: number) => { at: number[]; angle: number } }) {
  const { context, random, foliage: { blossom, size: grown }, species: { flowers, leafSize }, length } = brush
  if (!blossom || !flowers) return
  const flower = (flowers.size / (leafSize * spread)) * size
  for (let i = 0; i < count; i++) {
    const { at, angle } = place(i)
    const reach = flower * (flowers.kind === 'raceme' ? 8.6 : 3)
    const foot = keepInside({ at, angle, length: reach, from: size * flowerRoom.from, to: size * flowerRoom.to })
    drawBlossom({ context, random, flowers, blossom, size: flower, at: foot, angle })
    const leaf = { angle: angle + (random() < 0.5 ? -1 : 1) * (0.9 + random() * 0.8), length: length * (0.45 + random() * 0.3) * grown }
    drawLeaf({ ...brush, ...leaf, at: keepInside({ at: foot, ...leaf, from: size * flowerRoom.from, to: size * flowerRoom.to }), tone: 130 + random() * 70 })
  }
}

/** Spreads the missing leaves evenly */
function isGone({ i, share }: { i: number; share: number }) {
  return (i * 0.618034) % 1 >= share
}

/** A leaf cut off by the edge of its card would show the card, so it moves inwards */
function keepInside({ at, angle, length, from = 0, to = size }: { at: number[]; angle: number; length: number; from?: number; to?: number }) {
  const room = length * 0.5
  const middle = [at[0] + Math.sin(angle) * room, at[1] + Math.cos(angle) * room]
  return at.map((value, i) => value + MathUtils.clamp(middle[i], from + room, to - room) - middle[i])
}

/** Many small leafy twigs gathered in uneven tufts, with ragged edges and gaps to look through */
function drawClump(brush: Brush) {
  const { context, random, species, foliage } = brush
  // long compound leaves are shortened, or they would not fit between the twigs
  const length = Math.min(brush.length, size * 0.1)
  const leafArea = length * length * leafFill[species.leafShape]
  const count = Math.min(4200, Math.round((size * size * clumpCover) / leafArea))
  const perTwig = 5
  // clumps of weeping trees are narrow and hang
  const slim = 1 - Math.min(species.twigDroop, 1.5) * 0.3
  const twigs = Math.ceil((count * slim) / perTwig)
  for (let twig = 0; twig < twigs; twig++) {
    // a sunflower pattern spreads the tufts, so no clump is lopsided
    const tuft = twig % tufts
    const outwards = Math.sqrt((tuft + 0.4) / tufts) * size * 0.37
    const spin = random() * Math.PI * 2
    const stray = random() * size * (0.09 + ((tuft * 7) % 5) * 0.016)
    const from = [size / 2 + (Math.cos(tuft * 2.39996) * outwards + Math.cos(spin) * stray) * slim, size / 2 + Math.sin(tuft * 2.39996) * outwards + Math.sin(spin) * stray]
    const heading = random() * Math.PI * 2
    const reach = Math.min(length * 1.9, size * 0.14)
    const shade = 75 + random() * 90
    context.strokeStyle = foliage.blossom ? twigUnderFlowers : 'rgb(110 255 128)'
    context.lineWidth = size * 0.003
    if (foliage.bare === 0) line(context, from, [from[0] + Math.sin(heading) * reach, from[1] + Math.cos(heading) * reach])
    for (let i = 0; i < perTwig; i++) {
      const t = (i + 0.6) / perTwig
      const at = [from[0] + Math.sin(heading) * reach * t, from[1] + Math.cos(heading) * reach * t]
      const [dx, dy] = [at[0] / size - 0.5, at[1] / size - 0.5]
      if (Math.hypot(dx, dy) > 0.5 - length / size || isGone({ i: twig * perTwig + i, share: foliage.share })) continue
      drawLeaf({ ...brush, at, angle: heading + (i % 2 ? 1 : -1) * (0.4 + random() * 0.9), length: length * (0.75 + random() * 0.4) * foliage.size, tone: shade + random() * 65 })
    }
  }
  drawFlowers({ brush, count: species.flowers ? clusters[species.flowers.kind].clump : 0, spread: 2, place: (i) => {
    const outwards = Math.sqrt(((i % tufts) + 0.4) / tufts) * size * 0.37
    const way = (i % tufts) * 2.39996
    const stray = () => (random() - 0.5) * size * 0.16
    return { at: [size / 2 + Math.cos(way) * outwards * slim + stray(), size / 2 + Math.sin(way) * outwards + stray()], angle: random() * Math.PI * 2 }
  } })
}

function drawLeaf({ context, species, random, length, at, angle, tone }: Brush & { at: number[]; angle: number; tone: number }) {
  const hue = Math.floor(random() * 255)
  context.save()
  context.translate(at[0], at[1])
  context.rotate(-angle)
  // seen at a slant, a leaf looks narrower or shorter
  context.scale(0.55 + random() * 0.45, 0.7 + random() * 0.3)
  context.fillStyle = `rgb(${tone} 0 ${hue})`
  context.strokeStyle = `rgb(${tone * 0.8} 0 ${hue})`
  context.lineWidth = length * 0.018
  if (species.leafShape === 'pinnate') drawLeaflets(context, length)
  else drawBlade({ context, shape: species.leafShape, length })
  context.restore()
}

function drawLeaflets(context: OffscreenCanvasRenderingContext2D, length: number) {
  line(context, [0, 0], [0, length * 0.8])
  for (let i = 0; i < 9; i++) {
    const side = i === 8 ? 0 : i % 2 ? 1 : -1
    context.save()
    context.translate(0, length * (0.2 + Math.floor(i / 2) * 0.15))
    context.rotate(-side * 0.95)
    drawBlade({ context, shape: 'pinnate', length: length * 0.36 })
    context.restore()
  }
}

/** One leaf blade growing along +y from its stalk */
function drawBlade({ context, shape, length }: { context: OffscreenCanvasRenderingContext2D; shape: TreeSpecies['leafShape']; length: number }) {
  const width = length * { heart: 0.44, palmate: 0.52, oval: 0.36, pinnate: 0.2, triangle: 0.44, needle: 0 }[shape]
  context.beginPath()
  if (shape === 'palmate') {
    for (const [x, y] of palmateHalf) context.lineTo(-x * length, y * length)
    for (const [x, y] of palmateHalf.toReversed()) context.lineTo(x * length, y * length)
  } else {
    const shoulder = shape === 'heart' || shape === 'triangle' ? 0.02 : 0.3
    context.moveTo(0, 0)
    context.bezierCurveTo(-width * 1.35, length * shoulder, -width * 0.8, length * 0.68, 0, length)
    context.bezierCurveTo(width * 0.8, length * 0.68, width * 1.35, length * shoulder, 0, 0)
  }
  context.fill()
  line(context, [0, 0], [0, length * 0.9])
}

/** Spruce twigs are flat combs with room between the shoots; pine twigs end in round tufts of long needles */
function drawNeedles(brush: Brush, spread: number) {
  const { context, species, random, length } = brush
  const isPine = species.leafLength > 0.04
  const shoots = Math.round(species.leafCount * (spread > 1 ? (isPine ? 3.5 : 2.2) : 1))
  for (let shoot = 0; shoot < shoots; shoot++) {
    const t = shoot / shoots
    const side = shoot === 0 ? 0 : shoot % 2 ? 1 : -1
    const start = [size / 2, shoot === 0 ? 0 : size * (0.04 + t * 0.7 + random() * 0.04)]
    const reach = shoot === 0 ? size * 0.9 : size * (0.42 - t * 0.27) * (0.5 + random() * 0.6)
    const angle = side * (0.65 + random() * 0.45)
    context.lineWidth = length * (isPine ? 0.06 : 0.14)
    context.strokeStyle = 'rgb(110 255 128)'
    line(context, start, [start[0] + Math.sin(angle) * reach, start[1] + Math.cos(angle) * reach])
    // pine needles stand only on the last years of growth
    drawShoot({ ...brush, start, angle, reach, bare: isPine ? Math.max(0, reach - length * 1.1) : 0, lean: isPine ? 1.15 : 0.8 })
  }
}

function drawShoot({ context, random, length, start, angle, reach, bare, lean }: Brush & { start: number[]; angle: number; reach: number; bare: number; lean: number }) {
  const shade = 85 + random() * 60
  context.lineWidth = Math.max(length * 0.05, size * 0.0035)
  for (let i = bare; i < reach; i += length * 0.05) {
    const from = [start[0] + Math.sin(angle) * i, start[1] + Math.cos(angle) * i]
    const tilted = angle + (random() - 0.5) * 2 * lean
    const grown = length * (0.7 + random() * 0.4)
    context.strokeStyle = `rgb(${shade + random() * 80} 0 ${Math.floor(random() * 255)})`
    line(context, from, [from[0] + Math.sin(tilted) * grown, from[1] + Math.cos(tilted) * grown])
  }
}

function line(context: OffscreenCanvasRenderingContext2D, from: number[], to: number[]) {
  context.beginPath()
  context.moveTo(from[0], from[1])
  context.lineTo(to[0], to[1])
  context.stroke()
}

/** Fill the empty pixels with average leaf values, so smaller mipmaps get no dark fringe */
function fillGaps({ data }: ImageData) {
  const pixels = new Uint8Array(data)
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3] > 8) continue
    pixels[i] = 150
    pixels[i + 1] = 0
    pixels[i + 2] = 128
  }
  return pixels
}

/** Averaging blurs a cut-out away, so the opacity of each smaller level is raised until it covers as much as the full size */
function createMipmaps({ pixels, isBlooming }: { pixels: Uint8Array<ArrayBuffer>; isBlooming: boolean }): LeafLevel[] {
  const levels = [{ data: pixels, width: size, height: size }]
  while (levels[levels.length - 1].width > 1) {
    const { data, width } = levels[levels.length - 1]
    levels.push({ data: isBlooming ? halveByCover(data, width) : halve(data, width), width: width / 2, height: width / 2 })
  }
  // scaled only at the end, or each level would build on the raised opacity of the last
  let wanted = coverOf(pixels, 1)
  for (const { data } of levels.slice(1)) {
    wanted *= coverKept
    raiseOpacity(data, wanted)
  }
  return levels
}

function halve(data: Uint8Array, width: number) {
  const half = new Uint8Array(data.length / 4)
  for (let i = 0; i < half.length; i++) {
    const channel = i % 4
    const pixel = (i - channel) / 4
    const a = (Math.floor(pixel / (width / 2)) * 2 * width + (pixel % (width / 2)) * 2) * 4 + channel
    half[i] = Math.round((data[a] + data[a + 4] + data[a + width * 4] + data[a + width * 4 + 4]) / 4)
  }
  return half
}

/** The same, but gaps do not count for the colours: white petals would turn green at a distance */
function halveByCover(data: Uint8Array, width: number) {
  const half = new Uint8Array(data.length / 4)
  const side = width / 2
  for (let pixel = 0; pixel < side * side; pixel++) {
    const first = (Math.floor(pixel / side) * 2 * width + (pixel % side) * 2) * 4
    const [second, third, fourth] = [first + 4, first + width * 4, first + width * 4 + 4]
    const sum = data[first + 3] + data[second + 3] + data[third + 3] + data[fourth + 3]
    half[pixel * 4 + 3] = Math.round(sum / 4)
    for (let channel = 0; channel < 3; channel++) {
      const colour = sum > 0
        ? (data[first + channel] * data[first + 3] + data[second + channel] * data[second + 3] + data[third + channel] * data[third + 3] + data[fourth + channel] * data[fourth + 3]) / sum
        : (data[first + channel] + data[second + channel] + data[third + channel] + data[fourth + channel]) / 4
      half[pixel * 4 + channel] = Math.round(colour)
    }
  }
  return half
}

/** Gives empty pixels the colour of the next smaller size, so that petals have no rim of leaf green */
function spreadColours(levels: LeafLevel[]) {
  for (let level = levels.length - 2; level >= 0; level--) {
    const { data, width } = levels[level]
    const { data: smaller, width: side } = levels[level + 1]
    for (let pixel = 0; pixel < width * width; pixel++) {
      if (data[pixel * 4 + 3] > 8) continue
      const from = ((Math.floor(pixel / width) >> 1) * side + ((pixel % width) >> 1)) * 4
      for (let channel = 0; channel < 3; channel++) data[pixel * 4 + channel] = smaller[from + channel]
    }
  }
}

function raiseOpacity(data: Uint8Array, wanted: number) {
  let [low, high] = [0.25, 8]
  for (let i = 0; i < 12; i++) {
    const gain = (low + high) / 2
    if (coverOf(data, gain) < wanted) low = gain
    else high = gain
  }
  for (let i = 3; i < data.length; i += 4) data[i] = Math.min(255, data[i] * high)
}

/** Share of pixels that stay after the cut-out */
function coverOf(data: Uint8Array, gain: number) {
  let kept = 0
  for (let i = 3; i < data.length; i += 4) if (data[i] * gain > leafAlphaTest * 255) kept++
  return (kept * 4) / data.length
}
