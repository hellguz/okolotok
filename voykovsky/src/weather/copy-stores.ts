import type { WeatherStores } from './weather-stores'

/** Stores that do not change along with the given ones */
export function copyStores(stores: WeatherStores): WeatherStores {
  return { ...stores, depths: { ...stores.depths }, slid: { ...stores.slid } }
}
