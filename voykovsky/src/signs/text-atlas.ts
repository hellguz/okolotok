import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RedFormat } from 'three/webgpu'
import { packForPhones } from '../textures/pack-for-phones'
import type { GlyphSet, TextLine } from './glyph-set'
import type { FontName } from './sign-data'

/** Place in the texture and in font sizes: from the start of the line and from its foot */
export interface AtlasCell { uv: [number, number, number, number]; box: [number, number, number, number] }

const height = 4096
/** From so many boards on, a place gets a texture of double width */
const manyBoards = 200
const pad = 5
/** Pixels; heights of rows are multiples of this */
const rowStep = 4
const [below, above] = [0.32, 1.12]
/** Pixels per font size for letters of at least so many metres; small print is only seen here from far away */
const steps = [{ from: 0.28, pixels: 54 }, { from: 0.12, pixels: 34 }, { from: 0, pixels: 20 }]

/** Coverage of every line of text once, for signs far away and for print on posters; the colour comes from the vertices, so shrunken copies never get dark fringes */
export class TextAtlas {
  /** Middle of a fully covered spot, for plain shapes */
  readonly solid: [number, number, number, number]
  private readonly cells = new Map<string, AtlasCell>()
  private readonly context: OffscreenCanvasRenderingContext2D
  /** Rows that still have room, by their height, so that small print does not lie in tall rows */
  private readonly rows = new Map<number, { x: number; y: number }>()
  private y = 24
  private readonly glyphs: GlyphSet
  private readonly width: number

  constructor({ glyphs, boards }: { glyphs: GlyphSet; boards: number }) {
    this.glyphs = glyphs
    const width = boards < manyBoards ? 2048 : 4096
    this.width = width
    const context = new OffscreenCanvas(width, height).getContext('2d', { willReadFrequently: true })
    if (!context) throw new Error('No 2D canvas for the signs')
    this.context = context
    context.fillStyle = '#000000'
    context.fillRect(0, 0, width, height)
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, 20, 20)
    const middle = [10 / width, 1 - 10 / height]
    this.solid = [middle[0], middle[1], middle[0], middle[1]]
  }

  find({ text, font, metres, isRim = false }: { text: string; font: FontName; metres: number; isRim?: boolean }) {
    const { width } = this
    const pixels = steps.find(({ from }) => metres >= from)?.pixels ?? 20
    const key = `${font}${isRim}${pixels}${text}`
    const known = this.cells.get(key)
    if (known) return known
    const line = this.glyphs.lay({ text, font, isRim })
    const size = Math.min(pixels, (width - pad * 4) / (line.width + 0.4))
    const [w, h] = [Math.ceil((line.width + 0.3) * size) + pad * 2, Math.ceil((below + above) * size) + pad * 2]
    const { x, y } = this.takeRoom({ w, h: Math.ceil(h / rowStep) * rowStep })
    const [left, foot] = [x + pad + 0.15 * size, y + h - pad - below * size]
    this.draw({ line, left, foot, size })
    const cell: AtlasCell = {
      uv: [x / width, 1 - (y + h) / height, (x + w) / width, 1 - y / height],
      box: [(x - left) / size, (foot - y - h) / size, (x + w - left) / size, (foot - y) / size],
    }
    this.cells.set(key, cell)
    return cell
  }

  /** Once, when all lines are found: the canvas of 64 MB goes */
  createTexture() {
    const { width } = this
    const { data } = this.context.getImageData(0, 0, width, height)
    this.context.canvas.width = 0
    const coverage = new Uint8Array(width * height)
    // the first row of a data texture is its lowest
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) coverage[(height - 1 - y) * width + x] = data[(y * width + x) * 4]
    const map = new DataTexture(coverage, width, height, RedFormat)
    map.magFilter = LinearFilter
    map.minFilter = LinearMipmapLinearFilter
    map.generateMipmaps = true
    map.anisotropy = 8
    map.needsUpdate = true
    void packForPhones({ picture: { map, kind: 'coverage' } })
    return map
  }

  /** Free spot in a row of this height, or in a new one */
  private takeRoom({ w, h }: { w: number; h: number }) {
    const open = this.rows.get(h)
    if (open && open.x + w <= this.width) {
      const spot = { ...open }
      open.x += w
      return spot
    }
    if (this.y + h > height) throw new Error('The texture of the signs is full')
    const spot = { x: 0, y: this.y }
    this.rows.set(h, { x: w, y: this.y })
    this.y += h
    return spot
  }

  private draw({ line, left, foot, size }: { line: TextLine; left: number; foot: number; size: number }) {
    const { context } = this
    context.beginPath()
    for (const { piece, x } of line.pieces) {
      for (const loop of piece.loops) {
        loop.forEach((point, i) => {
          const [px, py] = [left + (x + point.x) * size, foot - point.y * size]
          if (i) context.lineTo(px, py)
          else context.moveTo(px, py)
        })
        context.closePath()
      }
    }
    context.fill()
  }
}
