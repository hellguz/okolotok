import type { Spell } from './spell'
import type { WeatherByHand } from './weather-by-hand'
import type { WeatherState } from './weather-state'
import type { WeatherStores } from './weather-stores'

/** Where the weather of some settings is heading; made once per change of the settings, see plan-weather.ts */
export interface WeatherPlan {
  /** Goals of the drivers */
  temperature: number
  humidity: number
  wind: number
  windDirection: number
  precipitation: number
  haze: number
  mist: number
  /** The past with the weather of the settings as its end, and what that leaves on the ground */
  spells: Spell[]
  end: WeatherStores
  /** By date */
  litter: number
  litterDecay: number
  fluff: number
  pollen: number
  /** How much of the usual dirt snow takes, 1 is usual */
  snowDirt: number
  /** 1 at night, 0 under a high sun */
  darkness: number
  /** 1 under an open sky, 0 under closed clouds */
  openSky: number
  byHand: WeatherByHand
}

/** What the steps read and write; one object that lives as long as the weather, so that frames leave no garbage */
export interface WeatherMoment {
  state: WeatherState
  plan: WeatherPlan
  /** Seconds that pass in this step */
  seconds: number
  /** Share of the heaviest rain or snowfall, before the temperature splits it */
  precipitation: number
  /** What lies and stands on the ground now and when the change began, and how far the change has come, 0-1 */
  stores: WeatherStores
  from: WeatherStores
  progress: number
}
