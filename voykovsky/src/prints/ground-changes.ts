import type { Weather } from '../weather/weather'
import type { GroundPast } from './print-store'

/** Metres of snow that the heaviest fall adds to prints in a second while the clock stands still, ten times as fast as in reality, so that a visitor sees it */
const visibleFall = 4e-5
/** Metres of loose snow that the heaviest fall brings in an hour, and degrees above which it falls as rain. The depth alone does not tell, because old snow settles while new snow falls */
const [hourly, melts] = [0.014, 1]
/** Seconds between two looks at the past */
const pause = 0.5
/** Thaw for each metre of snow that has melted */
const perMetre = 8
/** Metres of snow under which no print is left */
const thinnest = 0.002
/** Changes from which the prints have to be drawn again */
const seen = { fallen: 0.0015, thawed: 0.04 }

/** Adds up what the weather does to prints, from the values that the weather has anyway */
export class GroundChanges {
  readonly past: GroundPast = { fallen: 0, thawed: 0, seconds: 0 }
  /** All prints in snow are gone */
  isBare = false
  private weather: Weather
  private snow: number
  private slush: number
  private total: number
  private rest = pause
  private drawn = { fallen: 0, thawed: 0 }

  constructor(weather: Weather) {
    this.weather = weather
    this.snow = weather.stores.depths.openGround
    this.slush = weather.state.slush
    this.total = findFallen(weather)
  }

  /** Call once per picture after the weather */
  update(seconds: number) {
    const { past, weather } = this
    const { openGround } = weather.stores.depths
    const { slush, snowfall, snow } = weather.state
    past.seconds += seconds
    this.rest -= seconds
    if (this.rest <= 0) this.lookBack()
    past.fallen += (weather.speed > 0 ? 0 : snowfall * visibleFall * seconds)
    past.thawed += Math.max(this.snow - openGround, 0) * (weather.state.temperature > 0 ? perMetre : 0) + Math.max(slush - this.slush, 0)
    this.isBare = this.snow >= thinnest && openGround < thinnest && snow < thinnest
    this.snow = openGround
    this.slush = slush
  }

  /** Time that has passed by hand or in fast motion may have brought snow */
  private lookBack() {
    this.rest = pause
    const total = findFallen(this.weather)
    this.past.fallen += Math.max(total - this.total, 0)
    this.total = total
  }

  /** Whether prints look different from when this was last true */
  takeChange() {
    const { past, drawn } = this
    if (past.fallen - drawn.fallen < seen.fallen && past.thawed - drawn.thawed < seen.thawed) return false
    drawn.fallen = past.fallen
    drawn.thawed = past.thawed
    return true
  }
}

/** Metres of loose snow of all spells together */
function findFallen({ spells }: Weather) {
  let fallen = 0
  for (const { hours, temperature, precipitation } of spells) if (temperature < melts) fallen += hours * precipitation * hourly
  return fallen
}
