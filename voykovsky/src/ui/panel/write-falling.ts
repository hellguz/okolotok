import { findSnowShare } from '../../weather/find-snow-share'
import { texts } from './texts'

const { none, strengths, precipitation: names } = texts.weather

/** What comes down, such as: heavy snow */
export function writeFalling({ value, degrees }: { value: number; degrees: number }) {
  if (value < 0.005) return none
  const share = findSnowShare(degrees)
  const strength = strengths[value < 0.2 ? 0 : value < 0.55 ? 1 : value < 0.85 ? 2 : 3]
  return `${strength} ${names[share === 1 ? 'snow' : share === 0 ? 'rain' : 'sleet']}`
}
