import { copyStores } from './copy-stores'
import { stepWeather } from './step-weather'
import type { WeatherMoment } from './weather-moment'

/** Seconds of fast motion after which rime, fluff and pollen have reached their end */
const enough = 120

/** Jumps to the end of the planned weather */
export function finishWeather(moment: WeatherMoment) {
  const { state, plan } = moment
  Object.assign(state, bare, { temperature: plan.temperature, humidity: plan.humidity, wind: plan.wind, windDirection: plan.windDirection, haze: plan.haze, mist: plan.mist })
  Object.assign(moment, { precipitation: plan.precipitation, stores: copyStores(plan.end), progress: 1, seconds: 1 })
  for (let i = 0; i < enough; i++) stepWeather(moment)
}

const bare = { frost: 0, fluff: 0, pollen: 0 }
