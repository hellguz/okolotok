import type { ScreenSize } from './messages'

const [ink, faint, mark] = ['#ffffff', 'rgb(255 255 255 / 0.22)', '#f3b562']

/** Paints the facts, the line and the percent in the worker, so they go on while the page is busy. The places are those of #loading .facts in index.html */
export class Words {
  private canvas: OffscreenCanvas
  private pen: OffscreenCanvasRenderingContext2D
  private size: ScreenSize
  private last = ''

  constructor({ canvas, size }: { canvas: OffscreenCanvas; size: ScreenSize }) {
    const pen = canvas.getContext('2d')
    if (!pen) throw new Error('The words of the loading screen cannot be painted')
    this.canvas = canvas
    this.pen = pen
    this.size = size
    this.resize(size)
  }

  resize(size: ScreenSize) {
    this.size = size
    this.canvas.width = Math.round(size.words.width * size.pixelRatio)
    this.canvas.height = Math.round(size.words.height * size.pixelRatio)
    this.last = ''
  }

  paint({ fact, total }: { fact: string; total: number }) {
    const { pen, size: { pixelRatio, words: { width, height, font } } } = this
    const reach = Math.round(total * width * pixelRatio) / pixelRatio
    const percent = `${Math.floor(total * 100)}%`
    const state = `${fact} ${reach} ${percent}`
    if (state === this.last) return
    this.last = state
    pen.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0)
    pen.clearRect(0, 0, width, height)
    pen.fillStyle = ink
    pen.font = `${font}px system-ui, sans-serif`
    // long ones are drawn narrower instead of being cut off
    pen.fillText(fact, 0, font * 1.1, width)
    pen.font = '15px system-ui, sans-serif'
    pen.fillText(percent, 0, font * 2 + 26)
    pen.fillStyle = faint
    pen.fillRect(0, font * 2, width, 3)
    pen.fillStyle = mark
    pen.fillRect(0, font * 2, reach, 3)
  }
}
