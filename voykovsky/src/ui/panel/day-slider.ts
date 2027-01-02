import { createPart } from './create-part'
import { findDaylight } from './find-daylight'
import { showText } from './show-text'
import { texts } from './texts'
import { writeHour } from './write-hour'

const minutes = 24 * 60
/** Milliseconds in which the model may still tell the hour from before the last move */
const patience = 1000

/** Slider for the hour that looks like the sky of the day, with the way of the sun over the horizon */
export class DaySlider {
  readonly element: HTMLElement
  daylight = findDaylight({ month: 1, day: 1 })
  hour = 0
  private readonly input = createPart({ tag: 'input', attributes: { type: 'range', min: '0', max: String(minutes), step: '5', 'aria-label': texts.time.hour } })
  private readonly sky = createPart({ tag: 'div', name: 'sky' })
  private readonly sunrise = createPart({ tag: 'span', attributes: { title: texts.time.sunrise } })
  private readonly sunset = createPart({ tag: 'span', attributes: { title: texts.time.sunset } })
  private setAt = -Infinity

  constructor({ take }: { take: (hour: number) => void }) {
    this.input.addEventListener('input', () => take(Number(this.input.value) / 60))
    this.element = createPart({ tag: 'div', name: 'day', children: [this.sky, this.input, createPart({ tag: 'div', name: 'marks', children: [this.sunrise, this.sunset] })] })
  }

  /** The hour of the model, ignored for a moment after the slider was moved */
  show(hour: number) {
    if (performance.now() - this.setAt < patience) return
    this.paint(hour)
  }

  /** The hour that was asked for */
  set(hour: number) {
    this.setAt = performance.now()
    this.paint(hour)
  }

  showSky(date: { month: number; day: number }) {
    this.daylight = findDaylight(date)
    const { gradient, line, sunrise, sunset } = this.daylight
    this.sky.style.background = gradient
    this.sky.innerHTML = `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="horizon" d="M0 70H100"/><path class="way" d="${line}"/></svg>`
    for (const [part, hour, arrow] of [[this.sunrise, sunrise, '↑'], [this.sunset, sunset, '↓']] as const) {
      part.style.left = `${(hour / 24) * 100}%`
      showText({ part, text: `${arrow} ${writeHour(hour)}` })
    }
  }

  private paint(hour: number) {
    if (hour === this.hour) return
    this.hour = hour
    this.input.value = String(hour * 60)
    this.input.setAttribute('aria-valuetext', writeHour(hour))
  }
}
