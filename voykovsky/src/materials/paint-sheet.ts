export type Point = [number, number]

/** What a painted region is made of; paint is the share of the car's own colour, height is 0.5 on the flat sheet */
export interface Finish { colour: string; rough: number; metal: number; height: number; paint: number; glass: number }

interface Tile { left: number; bottom: number; width: number; height: number; scale: number; originX: number; originY: number }

/** Steepest slope the texture can hold, in metres of depth per pixel */
export const steepest = 0.002
/** Metres between the heights 0 and 1 */
const depth = 0.04
/** From a difference of the painted heights over two pixels to the stored slope */
const slopeShare = (127 * depth) / 510 / steepest
/** Pixels over which an edge of the relief is rounded, to each side */
const softness = 2

/** Paints one drawing in metres into colour, relief and masks at once, and packs them into the pixels of three textures: colour + mask, roughness + metalness, and the slope of the relief. The last two have two numbers per pixel */
export class PaintSheet {
  private contexts: OffscreenCanvasRenderingContext2D[]
  private size: { width: number; height: number }

  constructor({ size, ground }: { size: { width: number; height: number }; ground: Finish }) {
    this.size = size
    this.contexts = [createContext(size), createContext(size), createContext(size)]
    this.fill([[0, 0], [size.width, 0], [size.width, size.height], [0, size.height]], ground)
  }

  /** Run a drawing whose coordinates are metres inside a tile */
  tile({ left, bottom, width, height, scale, originX, originY }: Tile, draw: () => void) {
    for (const context of this.contexts) {
      context.save()
      context.beginPath()
      context.rect(left - 3, bottom - height - 3, width + 6, height + 6)
      context.clip()
      context.setTransform(scale, 0, 0, -scale, left - originX * scale, bottom + originY * scale)
    }
    draw()
    for (const context of this.contexts) context.restore()
  }

  fill(points: Point[], finish: Finish) {
    this.paint(finish, (context) => {
      trace({ context, points, isClosed: true })
      context.fill()
    })
  }

  line(points: Point[], { width, finish, isClosed = false }: { width: number; finish: Finish; isClosed?: boolean }) {
    this.paint(finish, (context) => {
      trace({ context, points, isClosed })
      context.lineWidth = width
      context.lineJoin = 'round'
      context.stroke()
    })
  }

  /** Limit a drawing to an outline */
  inside(outline: Point[], draw: () => void) {
    for (const context of this.contexts) {
      context.save()
      trace({ context, points: outline, isClosed: true })
      context.clip()
    }
    draw()
    for (const context of this.contexts) context.restore()
  }

  pack() {
    const { width, height } = this.size
    const [colour, relief, mask] = this.contexts.map((context) => context.getImageData(0, 0, width, height).data)
    const heights = softened({ relief, width, height })
    const base = new Uint8Array(colour.length)
    const finish = new Uint8Array(colour.length / 2)
    const slope = new Uint8Array(colour.length / 2).fill(128)
    for (let i = 0; i < colour.length; i += 4) {
      base[i] = colour[i]
      base[i + 1] = colour[i + 1]
      base[i + 2] = colour[i + 2]
      // 1 is the car's own paint, 0 is glass, everything else lies in the middle
      base[i + 3] = 128 + (mask[i] - mask[i + 1]) * 0.498
      finish[i / 2] = relief[i]
      finish[i / 2 + 1] = relief[i + 1]
    }
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const at = y * width + x
        slope[at * 2] = encodeSlope(heights[at + 1] - heights[at - 1])
        slope[at * 2 + 1] = encodeSlope(heights[at + width] - heights[at - width])
      }
    }
    return { colour: base, finish, slope }
  }

  private paint(finish: Finish, draw: (context: OffscreenCanvasRenderingContext2D) => void) {
    const styles = [finish.colour, rgb([finish.rough, finish.metal, finish.height]), rgb([finish.paint, finish.glass, 0])]
    this.contexts.forEach((context, i) => {
      context.fillStyle = styles[i]
      context.strokeStyle = styles[i]
      draw(context)
    })
  }
}

/** Difference of the painted heights two pixels apart as a slope around 128 */
function encodeSlope(difference: number) {
  const slope = difference * slopeShare
  return 128 + (slope > 127 ? 127 : slope < -127 ? -127 : slope)
}

/** Painted heights with rounded edges: sheet metal bends, it does not jump */
function softened({ relief, width, height }: { relief: Uint8ClampedArray; width: number; height: number }) {
  let from = new Float32Array(width * height)
  let to = new Float32Array(width * height)
  for (let i = 0; i < from.length; i++) from[i] = relief[i * 4 + 2]
  for (const smooth of [smoothRows, smoothColumns, smoothRows, smoothColumns]) {
    smooth({ from, to, width, height })
    ;[from, to] = [to, from]
  }
  return from
}

interface Smoothing { from: Float32Array; to: Float32Array; width: number; height: number }

/** Running mean along every row */
function smoothRows({ from, to, width, height }: Smoothing) {
  const share = 1 / (softness * 2 + 1)
  for (let start = 0; start < width * height; start += width) {
    const last = start + width - 1
    let sum = from[start] * softness
    for (let k = 0; k <= softness; k++) sum += from[start + k]
    for (let at = start; at <= last; at++) {
      to[at] = sum * share
      const ahead = at + softness + 1
      const behind = at - softness
      sum += from[ahead < last ? ahead : last] - from[behind > start ? behind : start]
    }
  }
}

/** Running mean along every column, a row at a time because that is how the memory lies */
function smoothColumns({ from, to, width, height }: Smoothing) {
  const share = 1 / (softness * 2 + 1)
  const sums = new Float32Array(width)
  for (let k = -softness; k <= softness; k++) {
    const row = Math.max(k, 0) * width
    for (let x = 0; x < width; x++) sums[x] += from[row + x]
  }
  for (let y = 0; y < height; y++) {
    const [row, ahead, behind] = [y, Math.min(y + softness + 1, height - 1), Math.max(y - softness, 0)].map((line) => line * width)
    for (let x = 0; x < width; x++) {
      to[row + x] = sums[x] * share
      sums[x] += from[ahead + x] - from[behind + x]
    }
  }
}

function trace({ context, points, isClosed }: { context: OffscreenCanvasRenderingContext2D; points: Point[]; isClosed: boolean }) {
  context.beginPath()
  points.forEach(([x, y], i) => (i === 0 ? context.moveTo(x, y) : context.lineTo(x, y)))
  if (isClosed) context.closePath()
}

function createContext({ width, height }: { width: number; height: number }) {
  // works in a worker as well as on the page
  const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('A 2D canvas is needed to paint the car textures')
  return context
}

function rgb(values: number[]) {
  return `rgb(${values.map((value) => Math.round(value * 255)).join(',')})`
}
