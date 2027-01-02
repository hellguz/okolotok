import { config } from '../config'
import type { ByHand } from './weather-by-hand'
import { weatherKinds } from './weather-kinds'

/** What rain or snow set by hand needs above it */
const closed = { cloudCover: 0.95, cloudDensity: 0.5 }

/** A kind of weather by its name, with the clouds that go with it as settings */
export function findWeather(name: string, precipitation: ByHand = 'automatic') {
  if (!(name in weatherKinds)) throw new Error(`The weather can be ${Object.keys(weatherKinds).join(', ')}, not ${name}`)
  const kind = weatherKinds[name]
  const { cloudCover = config.environment.cloudCover, cloudDensity = config.environment.cloudDensity } = kind
  const isWet = precipitation !== 'automatic' && precipitation > 0 && cloudCover < closed.cloudCover
  return { kind, clouds: isWet ? { ...closed } : { cloudCover, cloudDensity } }
}
