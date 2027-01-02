import type { Weather } from '../weather/weather'

/** Share of the water on a sole that is left after a step on dry ground */
const keeps = 0.72
/** Share of a soaked cover from which soles come out wet, and the wetness of the ground on which nobody sees a wet print */
const [soaked, drowned] = [0.3, 0.6]

/** Water on the soles of walkers, 0 to 1 each */
export class WetSoles {
  private water: Float32Array
  private weather: Weather

  constructor({ walkers, weather }: { walkers: number; weather: Weather }) {
    this.water = new Float32Array(walkers)
    this.weather = weather
  }

  /** Call for every step; returns how wet its print is */
  step(walker: number, isInPuddle: boolean) {
    const { slush, wetness, temperature, snow } = this.weather.state
    const isSoaked = snow > 0.002 && slush > soaked && temperature > -1
    this.water[walker] = isInPuddle || isSoaked ? 1 : this.water[walker] * keeps
    return isInPuddle || wetness > drowned ? 0 : this.water[walker]
  }
}
