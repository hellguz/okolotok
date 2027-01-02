import { createPart } from './create-part'
import { findTurn } from './find-turn'
import { lastPress } from './last-press'
import { texts } from './texts'

/** Milliseconds in which the model may still tell the direction from before the last move */
const patience = 1000
const step = 5

/** A round dial for where the wind comes from: drag it, or use the arrow keys. The slider inside is for keys, screen readers and fingers (finger-sliding.ts) */
export class WindDial {
  readonly element: HTMLElement
  private readonly input = createPart({ tag: 'input', attributes: { type: 'range', min: '0', max: '355', step: String(step), 'aria-label': texts.weather.windFrom } })
  private readonly face = createPart({ tag: 'div', name: 'face' })
  private readonly take: (from: number) => void
  private turnedAt = -Infinity

  constructor({ take }: { take: (from: number) => void }) {
    this.take = take
    this.face.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30"/><path class="ticks" d="M32 2v5M32 57v5M2 32h5M57 32h5"/><g class="arrow"><circle cx="32" cy="10" r="5"/><path d="M32 16v30M25 39l7 8 7-8"/></g></svg>'
    this.face.append(createPart({ tag: 'b', text: texts.weather.points[0] }))
    this.element = createPart({ tag: 'div', name: 'dial', attributes: { title: texts.weather.windFrom }, children: [this.input, this.face] })
    this.input.addEventListener('input', () => this.turn(Number(this.input.value)))
    this.face.addEventListener('pointerdown', (event) => this.grab(event))
    this.face.addEventListener('pointermove', (event) => this.follow(event))
  }

  /** False while the dial still waits for the model to follow the hand */
  show(from: number) {
    if (performance.now() - this.turnedAt < patience && this.turnedAt > lastPress.at) return false
    this.paint(from)
    return true
  }

  private grab(event: PointerEvent) {
    if (event.pointerType === 'touch') return
    event.preventDefault()
    this.face.setPointerCapture(event.pointerId)
    this.input.focus({ preventScroll: true })
    this.point(event)
  }

  private follow(event: PointerEvent) {
    if (event.pointerType !== 'touch' && this.face.hasPointerCapture(event.pointerId)) this.point(event)
  }

  private point({ clientX, clientY }: PointerEvent) {
    this.turn((Math.round(findTurn({ element: this.face, x: clientX, y: clientY }) / step) * step) % 360)
  }

  private turn(from: number) {
    this.turnedAt = performance.now()
    this.paint(from)
    this.take(from)
  }

  private paint(from: number) {
    this.input.value = String(from)
    this.input.setAttribute('aria-valuetext', texts.weather.points[Math.round(from / 45) % 8])
    this.face.style.setProperty('--from', `${from}deg`)
  }
}
