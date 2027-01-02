import type { Weather } from '../weather/weather'
import type { WalkingWeather } from './walking-weather'

/** Writes the weather of the app into the numbers that people follow; call it about once per second. The app knows no year, so weekdays are those of the given one */
export function readWalkingWeather({ weather, year, into }: { weather: Weather; year: number; into: WalkingWeather }) {
  const { state, stores, date } = weather
  const weekday = new Date(Date.UTC(year, date.month - 1, date.day)).getUTCDay()
  into.hour = date.hour
  into.isWeekend = weekday === 0 || weekday === 6
  into.temperature = state.temperature
  into.wind = state.wind
  into.rain = state.rain
  into.snowfall = state.snowfall
  into.ice = state.ice
  into.puddles = state.puddles * (1 - state.ice)
  into.flood = state.flood
  into.clearedSnow = stores.depths.clearedPath
  into.troddenSnow = stores.depths.troddenPath
  into.drivenSnow = stores.depths.drivenRoad
  into.openSnow = stores.depths.openGround
}
