import { findDateOfYear } from '../../environment/find-date-of-year'
import { findDayOfYear } from '../../environment/find-day-of-year'
import { Choice } from './choice'
import { createButton } from './create-button'
import { createPart } from './create-part'
import { findDaylight } from './find-daylight'
import { ListRow } from './list-row'
import { pace } from './pace'
import type { PanelModel, PanelSection } from './panel-section'
import { showText } from './show-text'
import { texts } from './texts'
import { writeDate } from './write-date'
import { writeHour } from './write-hour'

const words = texts.time
const nightAt = 23
/** Hours that pass in one second */
const speeds: Record<string, number> = { slow: 1 / 6, middle: 0.5, fast: 1, fastest: 6 }
const seasons = { winter: { month: 1, day: 20 }, spring: { month: 4, day: 25 }, summer: { month: 7, day: 1 }, autumn: { month: 10, day: 8 } }
const moments = ['dawn', 'noon', 'dusk', 'night'] as const
type Season = keyof typeof seasons
type Moment = (typeof moments)[number]

/** Exact steps for date and hour, and how fast time runs */
export function createDateSection({ weather }: PanelModel): PanelSection {
  const date = createPart({ tag: 'output' })
  const step = (days: number) => weather.goToDate(findDateOfYear(((findDayOfYear(weather.date) + days + 364) % 365) + 1))
  const row = createPart({ tag: 'div', name: 'dates', children: [date, createButton({ label: words.dayBefore, icon: 'left', name: 'small', isBare: true, press: () => step(-1) }), createButton({ label: words.dayAfter, icon: 'right', name: 'small', isBare: true, press: () => step(1) })] })
  const season = new Choice<Season>({
    label: words.day,
    options: [{ name: 'winter', label: words.winter }, { name: 'spring', label: words.spring }, { name: 'summer', label: words.summer }, { name: 'autumn', label: words.autumn }],
    take: (name) => weather.goToDate(seasons[name]),
  })
  const moment = new Choice<Moment>({
    label: words.hour,
    options: moments.map((name) => ({ name, label: words[name] })),
    take: (name) => weather.goToHour(findHours(weather.date)[name]),
  })
  const speed = new ListRow({
    label: words.speed,
    options: words.speeds,
    take: (name) => {
      pace.hours = speeds[name]
      if (weather.speed > 0) weather.play(pace.hours)
    },
  })
  speed.show('middle')
  return {
    page: 'weather',
    title: words.exact,
    content: [row, season.element, moment.element, speed.element],
    refresh: () => {
      const now = weather.date
      showText({ part: date, text: `${writeDate(now)}, ${writeHour(now.hour)}` })
      season.show(Object.entries(seasons).find(([, { month, day }]) => month === now.month && day === now.day)?.[0])
      const hours = findHours(now)
      moment.show(moments.find((name) => Math.abs(hours[name] - now.hour) < 0.05))
    },
  }
}

function findHours(date: { month: number; day: number }): Record<Moment, number> {
  const { dawn, noon, dusk } = findDaylight(date)
  return { dawn, noon, dusk, night: nightAt }
}
