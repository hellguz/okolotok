import { createButton } from './create-button'
import { createIcon } from './create-icon'
import { createPart } from './create-part'
import { findTile } from './find-tile'
import { pace } from './pace'
import type { PageName, PanelModel, PanelStatus } from './panel-section'
import { showText } from './show-text'
import { texts } from './texts'
import { writeDate } from './write-date'
import { writeDegrees } from './write-degrees'
import { writeHour } from './write-hour'

const words = texts.time

/** The top of the first page: a large clock, the date, the weather, and time that runs by itself */
export function createStatus(model: PanelModel): PanelStatus {
  const status = new Status(model)
  return { element: status.element, refresh: () => status.refresh(), tellAbout: (page) => tellAbout({ page, model }) }
}

class Status {
  readonly element: HTMLElement
  private readonly weather: PanelModel['weather']
  private readonly clock = createPart({ tag: 'output', name: 'clock' })
  private readonly date = createPart({ tag: 'span' })
  private readonly now = createPart({ tag: 'span' })
  private readonly player = createButton({ label: words.play, icon: 'play', name: 'small', isBare: true, press: () => this.togglePlay() })
  private isPlaying = false

  constructor({ weather }: PanelModel) {
    this.weather = weather
    this.element = createPart({ tag: 'div', name: 'status', children: [this.clock, createPart({ tag: 'div', name: 'moment', children: [this.date, this.now] }), this.player] })
  }

  refresh() {
    const { date, speed } = this.weather
    const causes = this.weather.readCauses()
    const tile = findTile(causes)
    showText({ part: this.clock, text: writeHour(date.hour) })
    showText({ part: this.date, text: writeDate(date) })
    showText({ part: this.now, text: [`${writeDegrees(causes.values.temperature.value)}°`, ...(tile ? [texts.weather.kinds[tile.name]] : [])].join(' ') })
    const isPlaying = speed > 0
    if (isPlaying === this.isPlaying) return
    this.isPlaying = isPlaying
    const label = isPlaying ? words.pause : words.play
    this.player.replaceChildren(createIcon(isPlaying ? 'pause' : 'play'))
    this.player.setAttribute('aria-label', label)
    this.player.title = label
  }

  private togglePlay() {
    if (this.isPlaying) this.weather.pause()
    else this.weather.play(pace.hours)
    this.refresh()
  }
}

function tellAbout({ page, model: { weather } }: { page: PageName; model: PanelModel }) {
  if (page !== 'weather') return ''
  const { isKindByHand, values } = weather.readCauses()
  return isKindByHand || Object.values(values).some(({ isAutomatic }) => !isAutomatic) ? texts.byHand : ''
}
