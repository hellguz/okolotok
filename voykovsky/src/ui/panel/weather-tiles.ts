import type { IconName } from './icons'

export interface WeatherTile {
  name: IconName & keyof typeof import('./texts').texts.weather.kinds
  /** Name in weather/weather-kinds.ts */
  kind: string
  /** Clouds that the kind does not bring by itself */
  clouds?: { cloudCover: number; cloudDensity: number }
}

/** From fair to wild, first what most people look for */
export const weatherTiles: WeatherTile[] = [
  { name: 'clear', kind: 'clear' },
  { name: 'clouds', kind: 'clear', clouds: { cloudCover: 0.95, cloudDensity: 0.5 } },
  { name: 'rain', kind: 'rain' },
  { name: 'snowfall', kind: 'snowfall' },
  { name: 'fog', kind: 'fog' },
  { name: 'downpour', kind: 'downpour' },
  { name: 'snow', kind: 'snow' },
  { name: 'thaw', kind: 'thaw' },
  { name: 'drizzle', kind: 'drizzle' },
  { name: 'after rain', kind: 'after rain' },
  { name: 'mist', kind: 'mist' },
  { name: 'blizzard', kind: 'blizzard' },
]
