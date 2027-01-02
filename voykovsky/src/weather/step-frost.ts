import { MathUtils } from 'three/webgpu'
import { approach } from './approach'
import type { WeatherMoment } from './weather-moment'

const { smoothstep } = MathUtils
/** Share left by day: a winter sun hardly touches rime in hard frost (°C below 0) */
const byDay = { mild: 0.3, bitter: 0.9, from: 4, to: 12 }
/** Seconds to grow in full, and to go in the sun and above 0 °C */
const pace = { grow: 16, sun: 12, warm: 5 }

/** Rime grows in clear, calm, damp and cold air, most at night, and in freezing mist */
export function stepFrost({ state, plan, seconds }: WeatherMoment) {
  const { frost } = plan.byHand
  if (frost !== 'automatic') {
    state.frost = frost
    return
  }
  const cold = smoothstep(-state.temperature, 0, 5)
  const calm = 1 - smoothstep(state.wind, 2, 7)
  const damp = smoothstep(state.humidity, 0.55, 0.85)
  const open = Math.max(plan.openSky, state.mist)
  const left = MathUtils.lerp(byDay.mild, byDay.bitter, smoothstep(-state.temperature, byDay.from, byDay.to))
  const isDry = state.rain + state.snowfall === 0 ? 1 : 0
  const goal = cold * calm * damp * open * isDry * (left + (1 - left) * plan.darkness)
  state.frost = approach(state.frost, goal, seconds / pace.grow, seconds / (state.temperature > 0 ? pace.warm : pace.sun))
}
