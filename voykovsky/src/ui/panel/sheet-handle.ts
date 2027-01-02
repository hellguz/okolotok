import { createPart } from './create-part'
import { texts } from './texts'

/** Height in pixels below which a dragged sheet closes, and the way of a pull that changes the position */
const closesAt = 130
const pull = 40
/** Pixels before a press becomes a drag */
const threshold = 6

/** Grip on top of the sheet of a phone: a tap changes between low and high, dragging down closes. The first page has only one height, and there a tap closes too */
export class SheetHandle {
  readonly element = createPart({ tag: 'button', name: 'handle', attributes: { type: 'button' } })
  private readonly sheet: HTMLElement
  private readonly close: () => void
  private grabbed: { y: number; height: number } | undefined = undefined
  private isDragging = false
  private isFixed = false

  constructor({ sheet, close }: { sheet: HTMLElement; close: () => void }) {
    this.sheet = sheet
    this.close = close
    this.element.addEventListener('click', () => this.press())
    this.element.addEventListener('pointerdown', (event) => this.grab(event))
    this.element.addEventListener('pointermove', (event) => this.drag(event))
    this.element.addEventListener('pointerup', () => this.drop())
    this.element.addEventListener('pointercancel', () => this.drop())
    this.lower({ isFixed: false })
  }

  lower({ isFixed }: { isFixed: boolean }) {
    this.isFixed = isFixed
    this.place(false)
  }

  private place(isHigh: boolean) {
    this.sheet.classList.toggle('high', isHigh)
    this.element.setAttribute('aria-label', this.isFixed ? texts.close : isHigh ? texts.lower : texts.higher)
    this.element.setAttribute('aria-expanded', String(isHigh))
  }

  private press() {
    if (!this.isDragging && this.isFixed) this.close()
    else if (!this.isDragging) this.place(!this.sheet.classList.contains('high'))
    this.isDragging = false
  }

  private grab({ clientY, pointerId }: PointerEvent) {
    this.isDragging = false
    this.element.setPointerCapture(pointerId)
    this.grabbed = { y: clientY, height: this.sheet.offsetHeight }
  }

  private drag({ clientY }: PointerEvent) {
    if (!this.grabbed) return
    const up = this.grabbed.y - clientY
    if (!this.isDragging && Math.abs(up) < threshold) return
    this.isDragging = true
    this.sheet.classList.add('dragged')
    this.sheet.style.height = `${this.grabbed.height + up}px`
  }

  private drop() {
    if (!this.grabbed) return
    const [from, to] = [this.grabbed.height, this.sheet.offsetHeight]
    this.grabbed = undefined
    this.sheet.classList.remove('dragged')
    this.sheet.style.height = ''
    if (!this.isDragging) return
    if (to < closesAt) this.close()
    else if (!this.isFixed && Math.abs(to - from) > pull) this.place(to > from)
  }
}
