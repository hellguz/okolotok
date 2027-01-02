import { local } from '../place/local'
import { peopleSettings } from './people-settings'
import type { WalkingWeather } from './walking-weather'

/** How many more walk around busy places at the busiest hour */
const busiest = local.busy.reduce((sum, { people }) => sum + people, 0)

/** How many people are outside at this hour in this weather */
export function countPeople({ hour, isWeekend, temperature, wind, rain, snowfall, ice }: WalkingWeather) {
  const { weekday, weekend, outIn, capacity, share } = peopleSettings
  const counts = isWeekend ? weekend : weekday
  const from = Math.floor(hour) % 24
  const usual = counts[from] + (counts[from + 1] - counts[from]) * (hour - Math.floor(hour))
  const wet = worsen(rain, outIn.lightRain, outIn.downpour)
  const white = Math.min(worsen(snowfall, outIn.lightSnow, 0.7), 1 - (1 - outIn.blizzard) * Math.min(snowfall * 1.5, 1) * between(wind, 7, 13))
  const cold = 1 - (1 - outIn.frost) * between(-temperature, 10, 20)
  const hot = 1 - (1 - outIn.heat) * between(temperature, 28, 34)
  const slippery = 1 - (1 - outIn.ice) * between(ice, 0.4, 0.9)
  return Math.round(Math.min(usual * share * (local.people + busiest / Math.max(...weekday)) * Math.min(wet, white, cold, hot, slippery), capacity))
}

/** From everyone in dry weather over the share in light rain to that in the worst */
function worsen(strength: number, light: number, worst: number) {
  return strength < 0.2 ? 1 - (1 - light) * (strength / 0.2) : light + (worst - light) * Math.min((strength - 0.2) / 0.6, 1)
}

function between(value: number, low: number, high: number) {
  return Math.min(Math.max((value - low) / (high - low), 0), 1)
}
