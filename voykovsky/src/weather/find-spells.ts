import { MathUtils } from 'three/webgpu'
import type { EnvironmentSettings } from '../environment/environment'
import { findHourOfYear } from './find-hour-of-year'
import { findNowTemperature } from './find-now-temperature'
import { findOpenSky } from './find-open-sky'
import { listByHand } from './list-by-hand'
import { localYear } from './local-year'
import { readSpells } from './read-spells'
import { resolveWeather } from './resolve-weather'
import type { Spell } from './spell'

const { euclideanModulo, RAD2DEG } = MathUtils

/** The past of some settings; the weather of now is its last spell: the usual for date and hour, shifted by the kind of weather, with what was set by hand on top. Automatic weather that nobody has changed the past of has the one of the year */
export function findSpells(settings: EnvironmentSettings): Spell[] {
  const { month, day, hour, weather, days, precipitation, wind, windDirection } = settings
  const { kind } = resolveWeather(settings)
  const isYear = settings.spells === '' && weather === 'automatic'
  const past = isYear ? putByHand({ past: localYear.listPast(findHourOfYear({ month, day, hour })), settings, hours: days === 'automatic' ? 0 : days * 24 - kind.hours }) : readSpells(settings.spells)
  // in the year other days than automatic only say since when numbers are set by hand, unless somebody asked for the length itself
  const isUsualLength = days === 'automatic' || (isYear && !listByHand(settings).includes('days'))
  const hours = isUsualLength ? kind.hours : days * 24
  // what a kind of weather starts with lies there only if nothing is known about the time before
  const isFirst = past.length === 0
  return [...past, {
    hours,
    temperature: findNowTemperature({ settings, hours }),
    precipitation: precipitation === 'automatic' ? kind.precipitation : precipitation,
    wind: wind === 'automatic' ? kind.wind : wind,
    windFrom: windDirection === 'automatic' ? euclideanModulo(kind.windDirection * RAD2DEG - 90, 360) : windDirection,
    openSky: findOpenSky(settings),
    snow: isFirst ? kind.snow : 0,
    puddles: isFirst ? kind.puddles : 0,
  }]
}

/** What was set by hand while time went on also counts for the fronts that have passed in the meantime */
function putByHand({ past, settings: { temperature, precipitation, wind, windDirection }, hours }: { past: Spell[]; settings: EnvironmentSettings; hours: number }) {
  const changed = [...past]
  for (let i = past.length - 1, left = hours; i >= 0 && left > 0; left -= past[i].hours, i--) {
    const spell = past[i]
    changed[i] = {
      ...spell,
      temperature: temperature === 'automatic' ? spell.temperature : temperature,
      precipitation: precipitation === 'automatic' ? spell.precipitation : precipitation,
      wind: wind === 'automatic' ? spell.wind : wind,
      windFrom: windDirection === 'automatic' ? spell.windFrom : windDirection,
    }
  }
  return changed
}
