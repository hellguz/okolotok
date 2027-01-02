import type { WeatherState } from './weather-state'

/** What the weather made of the ground, for people to read: centimetres, and shares from 0 to 1 */
export interface WeatherResults {
  snowCm: number
  crust: number
  slush: number
  ice: number
  iceCm: number
  frost: number
  wetness: number
  puddles: number
  floodCm: number
  mud: number
  leaves: number
  /** The same in a few words, such as: snow 32 cm, slush, ice 2.0 cm */
  text: string
}

export function readResults(state: WeatherState): WeatherResults {
  const { snow, crust, slush, ice, iceThickness, frost, wetness, puddles, flood, mud, litter } = state
  return { snowCm: snow * 100, crust, slush, ice, iceCm: iceThickness * 100, frost, wetness, puddles, floodCm: flood * 100, mud, leaves: litter, text: describe(state) }
}

function describe({ snow, crust, slush, temperature, puddles, wetness, flood, ice, iceThickness, mud, frost }: WeatherState) {
  const parts = [
    snow > 0.002 && `snow ${snow < 0.095 ? (snow * 100).toFixed(1) : Math.round(snow * 100)} cm`,
    snow > 0.002 && crust > 0.3 && 'crust',
    snow > 0.002 && slush > 0.3 && temperature > -2 && 'slush',
    ice > 0.05 && (iceThickness > 0.002 ? `ice ${(iceThickness * 100).toFixed(1)} cm` : 'ice'),
    flood > 0.002 && `water ${Math.round(flood * 100)} cm deep`,
    flood <= 0.002 && puddles > 0.1 && ice < 0.5 && 'puddles',
    wetness > 0.2 && puddles <= 0.1 && ice < 0.5 && 'wet',
    mud > 0.25 && 'mud',
    frost > 0.15 && 'frost',
  ].filter((part) => part !== false)
  return parts.join(', ') || 'dry'
}
