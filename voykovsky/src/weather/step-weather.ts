import { config } from '../config'
import { stepAirborneSeeds } from './step-airborne-seeds'
import { stepDrivers } from './step-drivers'
import { stepFrost } from './step-frost'
import { stepStores } from './step-stores'
import type { WeatherMoment } from './weather-moment'

/** Moves the weather on by the seconds of the moment: first what drives it, then what lies and stands on the ground */
export function stepWeather(moment: WeatherMoment) {
  const { state, plan } = moment
  stepDrivers(moment)
  stepStores(moment)
  stepFrost(moment)
  stepAirborneSeeds(moment)
  state.litter = plan.byHand.litter === 'automatic' ? plan.litter : plan.byHand.litter
  state.litterDecay = plan.litterDecay
  const { hasSnow, hasWetness, hasLeaves } = config.weather
  if (!hasSnow) state.snowfall = state.snow = state.snowAge = state.crust = state.slush = state.frost = 0
  if (!hasWetness) state.rain = state.wetness = state.puddles = state.flood = state.ice = state.iceThickness = state.mud = 0
  if (!hasLeaves) state.litter = 0
}
