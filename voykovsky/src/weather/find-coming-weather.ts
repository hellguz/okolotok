import type { EnvironmentSettings } from '../environment/environment'
import { createMoment } from './create-moment'
import type { WeatherState } from './weather-state'

/** How many results are kept, the newest last */
const most = 6
/** The environment asks several times for the same settings while it prepares a change, and in turn for those of the hour it shows and of the hour whose light it makes ahead; working one out takes a tenth of a second and more */
const kept = new Map<string, WeatherState>()

/** The finished weather that some settings lead to; read only */
export function findComingWeather(settings: EnvironmentSettings): Readonly<WeatherState> {
  const key = Object.values(settings).join()
  const known = kept.get(key)
  if (known) return known
  const { state } = createMoment(settings)
  kept.set(key, state)
  if (kept.size > most) kept.delete(kept.keys().next().value ?? '')
  return state
}
