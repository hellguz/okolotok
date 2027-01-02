import type { ByHand } from './weather-by-hand'

/** The weather itself, which people choose; what lies on the ground follows from it */
export interface WeatherCauses {
  /** One of the names in weather-kinds.ts */
  kind: string
  temperature: ByHand
  precipitation: ByHand
  wind: ByHand
  windDirection: ByHand
  cloudCover: ByHand
  cloudDensity: ByHand
  /** How long it has been like this */
  days: ByHand
}

export type CauseName = Exclude<keyof WeatherCauses, 'kind'>

export const causeSliders: { name: CauseName; label: string; from: number; to: number; step: number }[] = [
  { name: 'precipitation', label: 'rain or snow', from: 0, to: 1, step: 0.01 },
  { name: 'temperature', label: 'temperature °C', from: -30, to: 35, step: 0.5 },
  { name: 'wind', label: 'wind, m/s', from: 0, to: 20, step: 0.1 },
  { name: 'windDirection', label: 'wind from °', from: 0, to: 360, step: 1 },
  { name: 'cloudCover', label: 'cloud cover', from: 0, to: 1, step: 0.01 },
  { name: 'cloudDensity', label: 'cloud density', from: 0, to: 1, step: 0.01 },
  { name: 'days', label: 'for how long, days', from: 0, to: 14, step: 0.05 },
]
