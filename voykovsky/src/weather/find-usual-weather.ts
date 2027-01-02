import place from 'place-data'
import { climates } from './climates/climates'
import type { ByHand } from './weather-by-hand'
import { findWeather } from './find-weather'

const { usual } = climates[place.climate]

/** Settings for the typical weather of a date, for when nobody has picked the weather by hand */
export function findUsualWeather({ month, day, precipitation }: { month: number; day: number; precipitation?: ByHand }) {
  const { weather } = usual.findLast(({ from }) => month * 100 + day >= from) ?? usual[0]
  return { weather, ...findWeather(weather, precipitation).clouds }
}
