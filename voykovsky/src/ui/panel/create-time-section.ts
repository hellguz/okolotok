import { findDateOfYear } from '../../environment/find-date-of-year'
import { findDayOfYear } from '../../environment/find-day-of-year'
import { createButton } from './create-button'
import { createPart } from './create-part'
import { DaySlider } from './day-slider'
import type { PanelModel, PanelSection } from './panel-section'
import { texts } from './texts'
import { writeDate } from './write-date'

const words = texts.time

/** The sky of the day as a slider for the hour, and the year as a slider for the season */
export function createTimeSection(model: PanelModel): PanelSection {
  const time = new TimeSection(model)
  return { page: 'home', title: words.title, isUntitled: true, content: time.content, refresh: () => time.refresh() }
}

class TimeSection {
  readonly content: Node[]
  private readonly model: PanelModel
  private readonly day: DaySlider
  private readonly year = createPart({ tag: 'input', attributes: { type: 'range', min: '1', max: '365', step: '1', 'aria-label': words.day } })
  private readonly byHand: HTMLElement
  private shownDay = 0

  constructor(model: PanelModel) {
    this.model = model
    this.day = new DaySlider({ take: (hour) => this.goToHour(hour) })
    this.year.addEventListener('input', () => model.weather.goToDate(findDateOfYear(Number(this.year.value))))
    this.byHand = createPart({ tag: 'p', name: 'note by-hand', text: words.sunByHand, children: [createButton({ label: words.freeSun, name: 'automatic', press: () => model.settings.change({ manualSun: false }) })] })
    this.content = [
      this.byHand,
      this.day.element,
      createPart({ tag: 'div', name: 'year', children: [this.year, createPart({ tag: 'div', name: 'months', attributes: { 'aria-hidden': 'true' }, children: texts.months.map((month) => createPart({ tag: 'span', text: month[0] })) })] }),
    ]
  }

  refresh() {
    const { weather, settings } = this.model
    const { hour, month, day } = weather.date
    this.showDay({ month, day })
    this.day.show(hour)
    this.byHand.hidden = !settings.read('manualSun')
  }

  private showDay(date: { month: number; day: number }) {
    const dayOfYear = findDayOfYear(date)
    if (dayOfYear === this.shownDay) return
    this.shownDay = dayOfYear
    this.year.value = String(dayOfYear)
    this.year.setAttribute('aria-valuetext', writeDate(date))
    this.day.showSky(date)
  }

  private goToHour(hour: number) {
    this.day.set(hour)
    this.model.weather.goToHour(hour)
  }
}
