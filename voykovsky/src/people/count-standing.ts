import { peopleSettings } from './people-settings'
import type { StandingSpot } from './standing-spot'
import type { WalkingWeather } from './walking-weather'

/** How many stand at a spot at this hour in this weather; chance is from 0 to 1 and picks between fewest and most */
export function countStanding({ spot, weather, chance }: { spot: StandingSpot; weather: WalkingWeather; chance: number }) {
  const { hour, rain, snowfall, temperature } = weather
  const [fewest, most] = spot.people
  if (peopleSettings.share === 0) return 0
  const count = Math.round(fewest + (most - fewest) * chance)
  if (spot.kind === 'waiting') return hour < 5 || hour >= 23.5 ? 0 : count
  const isDry = rain < 0.05 && snowfall < 0.15
  if (hour < 9 || hour >= 21.5 || !isDry) return 0
  return temperature < (spot.kind === 'seated' ? 8 : -5) ? 0 : count
}
