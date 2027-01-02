/** Pixels before a press on a block becomes a drag */
const threshold = 8

/** Moves blocks of the strip by dragging, with mouse or finger. The buttons of the editor do the same */
export class SpellDrag {
  private readonly strip: HTMLElement
  private readonly move: (places: { from: number; to: number }) => void
  private grabbed: { id: number; x: number; y: number; block: HTMLElement } | undefined = undefined
  private target: HTMLElement | undefined = undefined
  private isDragging = false

  constructor({ strip, move }: { strip: HTMLElement; move: (places: { from: number; to: number }) => void }) {
    this.strip = strip
    this.move = move
    strip.addEventListener('pointerdown', (event) => this.grab(event))
    strip.addEventListener('pointermove', (event) => this.drag(event))
    strip.addEventListener('pointerup', (event) => this.drop(event))
    strip.addEventListener('pointercancel', () => this.end())
    // the click at the end of a drag must not open the editor
    strip.addEventListener('click', (event) => this.swallow(event), { capture: true })
  }

  private grab({ pointerId: id, clientX: x, clientY: y, target, button }: PointerEvent) {
    this.end()
    const block = findBlock(target)
    if (block && button === 0) this.grabbed = { id, x, y, block }
  }

  private drag({ pointerId, clientX, clientY }: PointerEvent) {
    const { grabbed } = this
    if (!grabbed || grabbed.id !== pointerId) return
    const [dx, dy] = [clientX - grabbed.x, clientY - grabbed.y]
    if (!this.isDragging && Math.hypot(dx, dy) < threshold) return
    if (!this.isDragging) this.strip.setPointerCapture(pointerId)
    this.isDragging = true
    grabbed.block.classList.add('dragged')
    grabbed.block.style.transform = `translate(${dx}px, ${dy}px)`
    const next = findBlock(document.elementsFromPoint(clientX, clientY).map(findBlock).find((block) => block && block !== grabbed.block) ?? null)
    if (next === this.target) return
    this.target?.classList.remove('target')
    next?.classList.add('target')
    this.target = next
  }

  private drop({ pointerId }: PointerEvent) {
    const { grabbed, target } = this
    if (!grabbed || grabbed.id !== pointerId || !this.isDragging) {
      this.grabbed = undefined
      return
    }
    this.release()
    if (target) this.move({ from: Number(grabbed.block.dataset.index), to: Number(target.dataset.index) })
  }

  private swallow(event: Event) {
    if (!this.isDragging) return
    this.isDragging = false
    event.stopPropagation()
  }

  private end() {
    this.release()
    this.isDragging = false
  }

  private release() {
    this.grabbed?.block.classList.remove('dragged')
    if (this.grabbed) this.grabbed.block.style.transform = ''
    this.target?.classList.remove('target')
    this.grabbed = undefined
    this.target = undefined
  }
}

function findBlock(target: EventTarget | null) {
  const block = target instanceof Element ? target.closest('[data-index]') : undefined
  return block instanceof HTMLElement ? block : undefined
}
