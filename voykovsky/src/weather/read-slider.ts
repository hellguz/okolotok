import { MathUtils } from 'three/webgpu'
import { mostFlood } from './most-flood'
import type { WeatherByHand } from './weather-by-hand'
import type { WeatherState } from './weather-state'

/** Position of a slider for the weather as it is, in the units of WeatherByHand */
export function readSlider({ name, state }: { name: keyof WeatherByHand; state: WeatherState }) {
  if (name === 'windDirection') return MathUtils.euclideanModulo(state.windDirection * MathUtils.RAD2DEG - 90, 360)
  if (name === 'precipitation') return state.rain + state.snowfall
  if (name === 'water') return state.flood > 0 ? 0.5 + (state.flood / mostFlood) * 0.5 : state.puddles * 0.5
  return state[name]
}
