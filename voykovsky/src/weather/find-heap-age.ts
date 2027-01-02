import type { WeatherStores } from './weather-stores'

/** Days of thaw after which heaps of snow look old */
const days = 3

/** How old heaps look, 0-1: thaw makes them dirty, crusty and pitted, as grit stays while snow melts */
export function findHeapAge({ wetDays, snowAge }: Pick<WeatherStores, 'wetDays' | 'snowAge'>) {
  return Math.min(wetDays / days, 1) * snowAge
}
