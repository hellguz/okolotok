import place from 'place-data'
import { MathUtils } from 'three/webgpu'
import type { EnvironmentSettings } from '../environment/environment'
import { findHourOfYear } from './find-hour-of-year'
import { findOpenSky } from './find-open-sky'
import { findUsualTemperature } from './find-usual-temperature'
import { climates } from './climates/climates'
import { localYear } from './local-year'
import { resolveWeather } from './resolve-weather'

const { clamp, lerp } = MathUtils
/** Share of the daily swing of temperature left under closed clouds */
const cloudySwing = 0.4
/** Hours in which the hour of the day counts; over a longer time day and night even out */
const halfDay = 12

/** Degrees Celsius at the hour of some settings, or with hours the mean of that long a spell up to it */
export function findNowTemperature({ settings, hours }: { settings: EnvironmentSettings; hours?: number }) {
  const { month, day, hour, temperature, weather, warmth } = settings
  if (temperature !== 'automatic') return temperature
  if (weather === 'automatic') {
    const at = findHourOfYear({ month, day, hour })
    return hours ? localYear.findMean({ until: at, hours }) : localYear.findTemperature(at)
  }
  const { kind } = resolveWeather(settings)
  const swing = lerp(cloudySwing, 1, findOpenSky(settings))
  const evened = Math.min(halfDay / Math.max(hours ?? 1, 1), 1)
  if (warmth !== 'automatic') return findUsualTemperature({ climate: climates[place.climate], month, day, hour, swing: swing * evened }) + warmth
  // a kind of weather happens only in its own range, and shows the mean of the time that it has lasted
  const lasted = settings.days === 'automatic' ? kind.hours : settings.days * 24
  return clamp(findUsualTemperature({ climate: climates[place.climate], month, day, hour, swing: swing * Math.min(halfDay / Math.max(lasted, 1), 1) }) + kind.shift, kind.coldest, kind.warmest)
}
