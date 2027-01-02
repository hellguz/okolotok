import { MathUtils } from 'three/webgpu'
import type { EnvironmentSettings } from '../environment/environment'
import { findHourOfYear } from './find-hour-of-year'
import { findWeather } from './find-weather'
import { localYear } from './local-year'
import { nameYearKind } from './name-year-kind'
import type { WeatherKind } from './weather-kinds'

const { DEG2RAD } = MathUtils

/** The kind of weather of some settings with the clouds that go with it; automatic weather is read from the year at date and hour */
export function resolveWeather({ month, day, hour, weather, temperature, precipitation }: Pick<EnvironmentSettings, 'month' | 'day' | 'hour' | 'weather' | 'temperature' | 'precipitation'>) {
  if (weather !== 'automatic') return { name: weather, ...findWeather(weather, precipitation) }
  const at = findHourOfYear({ month, day, hour })
  const { front, lasted } = localYear.findFront(at)
  const falling = precipitation === 'automatic' ? front.precipitation : precipitation
  const name = nameYearKind({ ...front, precipitation: falling, temperature: temperature === 'automatic' ? localYear.findTemperature(at) : temperature })
  const usual = findWeather(name, precipitation)
  const { cloudCover, cloudDensity } = front
  const isTooOpen = falling > 0 && front.precipitation === 0
  // what lies on the ground comes from the year, not from the kind
  const kind: WeatherKind = { ...usual.kind, precipitation: front.precipitation, wind: front.wind, windDirection: (front.windFrom + 90) * DEG2RAD, hours: lasted, snow: 0, puddles: 0 }
  return { name, kind, clouds: isTooOpen ? usual.clouds : { cloudCover, cloudDensity } }
}
