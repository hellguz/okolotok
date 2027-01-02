import type { EnvironmentSettings } from '../environment/environment'
import { findHourOfYear } from './find-hour-of-year'
import { localYear } from './local-year'
import type { Spell } from './spell'

/** The last hours of the automatic year, front by front, with the numbers of some settings in place of its own */
export function findYearSpells({ settings, hours }: { settings: EnvironmentSettings; hours: number }): Spell[] {
  const { temperature, precipitation, wind, windDirection } = settings
  return localYear.listFronts({ until: findHourOfYear(settings), hours }).map((spell) => ({
    ...spell,
    temperature: temperature === 'automatic' ? spell.temperature : temperature,
    precipitation: precipitation === 'automatic' ? spell.precipitation : precipitation,
    wind: wind === 'automatic' ? spell.wind : wind,
    windFrom: windDirection === 'automatic' ? spell.windFrom : windDirection,
  }))
}
