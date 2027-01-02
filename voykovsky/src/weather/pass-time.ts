import { advanceDate } from '../environment/advance-date'
import type { EnvironmentSettings } from '../environment/environment'
import { beginSpell } from './begin-spell'
import { findAutomaticSettings } from './find-automatic-settings'
import { findHourOfYear } from './find-hour-of-year'
import { keepByHand } from './keep-by-hand'
import { listByHand } from './list-by-hand'
import { localYear } from './local-year'
import { mostSpells } from './most-spells'
import { moveHour } from './move-hour'
import { passHours } from './pass-hours'

const drivers = ['temperature', 'precipitation', 'wind', 'windDirection', 'days']
/** Hours in a minute, the shortest step of the clock */
const minute = 1 / 60

/** Settings some hours later. Automatic weather goes through its year; a scenario keeps its kind of weather until midnight, when the year takes over with what lies on the ground by then */
export function passTime({ settings, hours }: { settings: EnvironmentSettings; hours: number }): EnvironmentSettings {
  if (!(hours > 0 && hours <= mostSpells.hours)) throw new Error(`Between 0 and ${mostSpells.hours} hours can pass at once, not ${hours}`)
  if (settings.weather === 'automatic') return settings.spells === '' ? passYear({ settings, hours }) : passFronts({ settings, hours })
  const untilMidnight = Math.max(24 - settings.hour, minute)
  if (hours < untilMidnight || listByHand(settings).includes('kind')) return passScenario({ settings, hours })
  const evening = passScenario({ settings, hours: untilMidnight })
  const night = { ...keepByHand({ ...evening, weather: 'automatic', warmth: 'automatic', spells: beginSpell(evening) }), days: 0 }
  return hours - untilMidnight < minute ? night : passTime({ settings: night, hours: hours - untilMidnight })
}

/** The temperature goes on through the day from where it is */
function passScenario({ settings, hours }: { settings: EnvironmentSettings; hours: number }): EnvironmentSettings {
  const passed = passHours({ settings, hours })
  const { temperature, warmth } = moveHour({ settings, hour: passed.hour })
  return { ...settings, ...passed, temperature, warmth }
}

/** Only the date moves; what was set by hand has then lasted longer */
function passYear({ settings, hours }: { settings: EnvironmentSettings; hours: number }): EnvironmentSettings {
  const next = findAutomaticSettings({ ...settings, ...advanceDate({ ...settings, hours }) })
  if (!listByHand(settings).some((name) => drivers.includes(name))) return next
  const { lasted } = localYear.findFront(findHourOfYear(settings))
  const before = settings.days === 'automatic' ? lasted : settings.days * 24
  return { ...next, days: Math.min(before + hours, mostSpells.hours) / 24 }
}

/** After a past of its own each new front of the year begins a new spell; once the list is full, the year goes on alone */
function passFronts({ settings, hours }: { settings: EnvironmentSettings; hours: number }): EnvironmentSettings {
  const { front, lasted } = localYear.findFront(findHourOfYear(settings))
  const left = Math.max(front.hours - lasted, minute)
  const step = Math.min(left, hours)
  const before = settings.days === 'automatic' ? lasted : settings.days * 24
  const longer = { ...settings, days: Math.min(before + step, mostSpells.hours) / 24 }
  const date = advanceDate({ ...settings, hours: step })
  if (hours < left) return { ...keepByHand({ ...longer, ...date }), days: longer.days }
  const spells = beginSpell(longer)
  const isFull = spells.split('_').length >= mostSpells.count
  const next = isFull ? findAutomaticSettings({ ...settings, ...date }) : { ...keepByHand({ ...settings, ...date, spells }), days: 0 }
  return hours - step < minute ? next : passTime({ settings: next, hours: hours - step })
}
