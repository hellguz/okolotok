import { createButton } from './create-button'
import { createPart } from './create-part'
import { lastPress } from './last-press'
import { showText } from './show-text'
import { texts } from './texts'

interface Options {
  label: string
  from: number
  to: number
  step: number
  /** The value in words or with its unit */
  write: (value: number) => string
  /** Called while the slider moves */
  take: (value: number) => void
  /** Gives the value back to the weather or the date; without it there is no such button */
  release?: () => void
  /** A text field next to it takes exact numbers */
  isTyped?: boolean
  /** Class for a track of its own */
  name?: string
}

/** Milliseconds in which the model may still tell the value from before the last move */
const patience = 1000

/** A native slider with its name and value above it, and a mark that tells whether it is automatic */
export class Slider {
  readonly element: HTMLElement
  readonly input: HTMLInputElement
  private readonly options: Options
  private readonly output = createPart({ tag: 'output' })
  private readonly field: HTMLInputElement | undefined
  private readonly automatic: HTMLButtonElement | undefined
  private movedAt = -Infinity
  private shown = NaN
  private isAutomatic: boolean | undefined = undefined

  constructor(options: Options) {
    const { label, from, to, step, isTyped = false, release, name = '' } = options
    this.options = options
    this.input = createPart({ tag: 'input', attributes: { type: 'range', min: String(from), max: String(to), step: String(step), 'aria-label': label } })
    this.input.addEventListener('input', () => this.move(Number(this.input.value)))
    this.element = createPart({ tag: 'div', name: `slider ${name}`, children: [createPart({ tag: 'span', name: 'name', text: label })] })
    if (isTyped) {
      this.field = createPart({ tag: 'input', name: 'exact', attributes: { type: 'text', inputmode: 'decimal', 'aria-label': texts.exactly(label) } })
      this.field.addEventListener('change', () => this.type())
      this.element.append(this.field)
    } else this.element.append(this.output)
    if (release) {
      this.automatic = createButton({ label: texts.auto, name: 'automatic', press: () => this.giveBack(release) })
      this.element.append(this.automatic)
    }
    this.element.append(this.input)
  }

  /** What the model says, ignored for a moment after the slider was moved */
  show({ value, isAutomatic = false }: { value: number; isAutomatic?: boolean }) {
    if (performance.now() - this.movedAt < patience && this.movedAt > lastPress.at) return
    this.paint({ value, isAutomatic })
  }

  /** Shows a value that a button next to it has just asked for */
  set(value: number) {
    this.movedAt = performance.now()
    this.paint({ value, isAutomatic: false })
  }

  /** When something else that the words tell has changed */
  rewrite() {
    const text = this.options.write(this.shown)
    this.input.setAttribute('aria-valuetext', text)
    showText({ part: this.output, text })
  }

  private move(value: number) {
    this.set(value)
    this.options.take(value)
  }

  private type() {
    if (!this.field) return
    const { from, to } = this.options
    const value = Number(this.field.value.replace(',', '.'))
    if (this.field.value.trim() === '' || !Number.isFinite(value)) {
      this.field.value = this.options.write(this.shown)
      return
    }
    this.move(Math.min(Math.max(value, from), to))
  }

  private giveBack(release: () => void) {
    release()
    // the button disappears, and the keyboard goes on from the slider
    this.input.focus({ preventScroll: true })
  }

  private paint({ value, isAutomatic }: { value: number; isAutomatic: boolean }) {
    if (isAutomatic !== this.isAutomatic) this.mark(isAutomatic)
    if (value === this.shown) return
    this.shown = value
    const { from, to, write } = this.options
    if (Number(this.input.value) !== value) this.input.value = String(value)
    this.input.style.setProperty('--share', String(Math.min(Math.max((value - from) / (to - from), 0), 1)))
    if (this.field && document.activeElement !== this.field) this.field.value = write(value)
    this.rewrite()
  }

  private mark(isAutomatic: boolean) {
    this.isAutomatic = isAutomatic
    this.element.classList.toggle('by-hand', !isAutomatic)
    if (!this.automatic) return
    const { label } = this.options
    this.automatic.hidden = isAutomatic
    this.automatic.setAttribute('aria-label', texts.letDecide(label))
  }
}
