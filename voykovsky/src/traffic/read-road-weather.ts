import type { Weather } from '../weather/weather'
import type { RoadWeather } from './read-driving-weather'

/** Metres that one sees in fog and in thick snowfall count from this share of haze */
const dense = 0.02
/** Share of a street that ploughs, salt and wheels wear bare at most, as in find-road-clear.ts */
const worn = 0.62

/** Writes the weather of the app into the numbers that drivers follow */
export function readRoadWeather({ weather: { state, stores }, into }: { weather: Weather; into: RoadWeather }) {
  const bare = stores.streetClear * worn
  into.wetness = Math.max(state.wetness, Math.min(state.rain * 2, 1), stores.depths.drivenRoad > 0.003 ? bare : 0)
  into.slush = stores.depths.drivenRoad > 0.003 ? state.slush : 0
  into.snow = stores.depths.drivenRoad * (1 - bare)
  into.ice = state.ice
  into.fog = Math.min(Math.max(state.mist, state.haze / dense, state.snowfall * 0.7), 1)
}
