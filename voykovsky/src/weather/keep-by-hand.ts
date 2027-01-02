import type { EnvironmentSettings } from '../environment/environment'
import { listByHand } from './list-by-hand'
import { resolveWeather } from './resolve-weather'

const drivers = ['temperature', 'precipitation', 'wind', 'windDirection', 'days'] as const
const clouds = ['cloudCover', 'cloudDensity'] as const

/** The same settings with every cause automatic that nobody set by hand, and the clouds that go with that */
export function keepByHand(settings: EnvironmentSettings): EnvironmentSettings {
  const names = listByHand(settings)
  const next = { ...settings }
  for (const name of drivers) if (!names.includes(name)) next[name] = 'automatic'
  const usual = resolveWeather(next).clouds
  for (const name of clouds) if (!names.includes(name)) next[name] = usual[name]
  return next
}
