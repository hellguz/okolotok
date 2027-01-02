import { MathUtils } from 'three/webgpu'
import { approach } from './approach'
import type { WeatherMoment } from './weather-moment'

/** Seconds to fill the air, and for rain to clear it */
const pace = { rise: 12, fall: 4 }

/** Fluff and pollen fly in dry air only; rain knocks them down and wet ground holds them */
export function stepAirborneSeeds({ state, plan, seconds }: WeatherMoment) {
  const { fluff, pollen } = plan.byHand
  const falling = Math.min((state.rain + state.snowfall) * 10, 1)
  const dry = (1 - falling) * (1 - MathUtils.smoothstep(state.wetness, 0.2, 0.7))
  const up = seconds / pace.rise
  const down = seconds / pace.fall
  state.fluff = fluff === 'automatic' ? approach(state.fluff, plan.fluff * dry, up, down) : fluff
  state.pollen = pollen === 'automatic' ? approach(state.pollen, plan.pollen * dry, up, down) : pollen
}
