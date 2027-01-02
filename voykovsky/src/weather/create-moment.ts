import type { EnvironmentSettings } from '../environment/environment'
import { copyStores } from './copy-stores'
import { finishWeather } from './finish-weather'
import { planWeather } from './plan-weather'
import type { WeatherMoment } from './weather-moment'

/** The weather that some settings end in: state holds what has fallen, melted and frozen by then */
export function createMoment(settings: EnvironmentSettings): WeatherMoment {
  const plan = planWeather(settings)
  const moment: WeatherMoment = {
    state: { temperature: 0, humidity: 0, wind: 0, windDirection: 0, gusts: 0, rain: 0, snowfall: 0, snow: 0, snowAge: 0, snowGrime: 0, snowDirt: 1, crust: 0, slush: 0, ice: 0, iceThickness: 0, frost: 0, wetness: 0, puddles: 0, flood: 0, litter: 0, litterDecay: 0, mud: 0, fluff: 0, pollen: 0, haze: 0, mist: 0 },
    plan,
    seconds: 0,
    precipitation: 0,
    stores: copyStores(plan.end),
    from: copyStores(plan.end),
    progress: 1,
  }
  finishWeather(moment)
  return moment
}
