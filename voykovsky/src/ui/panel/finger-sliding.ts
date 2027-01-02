import { findTurn } from './find-turn'

/** Pixels before a touch becomes a drag of the slider or a scroll of the page */
const threshold = 8
/** How much more a finger must go sideways than up or down to move a slider */
const clearly = 1.3
/** Width of the thumbs in pixels; their middle stays this far inside the track */
const thumb = 8
/** Milliseconds after a touch in which the browser may still move the slider in its own way, for example with the mouse events it makes from a tap */
const echo = 500
/** A touch this soon after the page moved only stops the scrolling */
const stopping = 150

interface Hold {
  id: number
  input: HTMLInputElement
  x: number
  y: number
  /** What the slider said before the touch */
  before: string
  /** What it should say now, whatever the browser does by itself */
  wanted: string
  way: 'open' | 'sliding' | 'scrolling'
  isTap: boolean
  endsAt: number
}

/** Fingers on all sliders inside an element: up and down scrolls the page and leaves the value alone, sideways moves the slider, a tap sets it. Mouse, pen and keys stay with the browser. The styles must give the sliders touch-action: pan-y */
export class FingerSliding {
  private readonly holds = new Map<HTMLInputElement, Hold>()
  private scrolledAt = -Infinity

  constructor(root: HTMLElement) {
    root.addEventListener('pointerdown', (event) => this.touch(event), { capture: true })
    root.addEventListener('pointermove', (event) => this.move(event))
    root.addEventListener('pointerup', (event) => this.lift(event))
    root.addEventListener('pointercancel', (event) => this.cancel(event))
    root.addEventListener('scroll', () => { this.scrolledAt = performance.now() }, { capture: true, passive: true })
    root.addEventListener('input', (event) => this.guard(event), { capture: true })
  }

  private touch({ target, pointerType, pointerId: id, clientX: x, clientY: y }: PointerEvent) {
    const input = findSlider(target)
    if (!input) return
    if (pointerType !== 'touch') {
      this.holds.delete(input)
      return
    }
    // the first finger keeps the slider
    if (this.holds.get(input)?.endsAt === Infinity) return
    this.holds.set(input, { id, input, x, y, before: input.value, wanted: input.value, way: 'open', isTap: performance.now() - this.scrolledAt > stopping, endsAt: Infinity })
  }

  private move(event: PointerEvent) {
    const hold = this.find(event)
    if (!hold) return
    const [across, along] = [Math.abs(event.clientX - hold.x), Math.abs(event.clientY - hold.y)]
    if (hold.way === 'open' && Math.max(across, along) >= threshold) hold.way = across > along * clearly ? 'sliding' : 'scrolling'
    if (hold.way === 'sliding') place({ hold, event })
  }

  private lift(event: PointerEvent) {
    const hold = this.find(event)
    if (!hold) return
    if (hold.way === 'open' && hold.isTap) place({ hold, event })
    hold.endsAt = performance.now() + echo
  }

  /** The browser scrolls, or something else took the finger */
  private cancel(event: PointerEvent) {
    const hold = this.find(event)
    if (!hold) return
    if (hold.way === 'sliding') write({ hold, value: hold.before })
    hold.endsAt = performance.now() + echo
  }

  /** The browser has its own rules for fingers on sliders, and they differ; what it does is taken back before anybody hears of it */
  private guard(event: Event) {
    const hold = event.target instanceof HTMLInputElement ? this.holds.get(event.target) : undefined
    if (!hold || !event.isTrusted || performance.now() > hold.endsAt) return
    event.stopImmediatePropagation()
    hold.input.value = hold.wanted
  }

  private find({ target, pointerId }: PointerEvent) {
    const input = findSlider(target)
    const hold = input && this.holds.get(input)
    return hold?.id === pointerId && hold.endsAt === Infinity ? hold : undefined
  }
}

/** The slider under a finger; that of the round dial lies behind its face */
function findSlider(target: EventTarget | null) {
  if (!(target instanceof Element)) return undefined
  const input = target.closest('.dial')?.querySelector('input') ?? target
  return input instanceof HTMLInputElement && input.type === 'range' && !input.disabled ? input : undefined
}

function place({ hold, event: { clientX: x, clientY: y } }: { hold: Hold; event: PointerEvent }) {
  const { input } = hold
  const dial = input.closest('.dial')
  if (dial) {
    // rounding up to a whole turn is north again
    const step = Number(input.step)
    write({ hold, value: String((Math.round(findTurn({ element: dial, x, y }) / step) * step) % 360) })
    return
  }
  const { left, width } = input.getBoundingClientRect()
  const share = Math.min(Math.max((x - left - thumb / 2) / (width - thumb), 0), 1)
  const [from, to] = [Number(input.min), Number(input.max)]
  write({ hold, value: String(from + share * (to - from)) })
}

/** The slider rounds the value to its steps */
function write({ hold, value }: { hold: Hold; value: string }) {
  const { input, wanted } = hold
  input.value = value
  if (input.value === wanted) return
  hold.wanted = input.value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
