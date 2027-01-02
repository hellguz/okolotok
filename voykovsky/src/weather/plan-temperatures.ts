import { MathUtils } from 'three/webgpu'
import { findDateOfYear } from '../environment/find-date-of-year'
import { followYear } from '../environment/follow-year'
import { findUsualTemperature } from './find-usual-temperature'
import type { Climate } from './climates/climate'
import { hoursOfYear } from './hours-of-year'
import type { YearFront } from './year-front'

const { lerp } = MathUtils

/** Hours between two turns from colder to warmer air */
const turnsAfter = 36
/** How much of one turn is left at the next */
const memory = 0.6
/** Share of the daily swing left without sun */
const dullSwing = 0.4
/** Hours over which one kind of weather passes into the next */
const blending = 9

/** Degrees Celsius for every full hour of the year: the usual of date and hour, with waves of colder and warmer air and what the sky does to it */
export function planTemperatures({ climate, fronts, random }: { climate: Climate; fronts: YearFront[]; random: () => number }): Float32Array {
  const waves = planWaves(random)
  const shifts = new Float32Array(hoursOfYear)
  const swings = new Float32Array(hoursOfYear)
  for (const { start, hours, kind } of fronts) {
    for (let hour = start; hour < start + hours; hour++) {
      shifts[hour] = followYear({ marks: climate.byKind[kind], day: Math.floor(hour / 24) + 1 })
      swings[hour] = kind === 'fair' || kind === 'mist' ? 1 : dullSwing
    }
  }
  const [shift, swing] = [smooth(shifts), smooth(swings)]
  return Float32Array.from(shifts, (_, hour) => {
    const day = Math.floor(hour / 24) + 1
    const usual = findUsualTemperature({ climate, ...findDateOfYear(day), hour: hour % 24, swing: swing[hour] })
    return usual + shift[hour] + followYear({ marks: climate.spread, day }) * readWave(waves, hour)
  })
}

/** Random steps that remember the one before; the year closes, as the list is read round */
function planWaves(random: () => number) {
  const count = Math.round(hoursOfYear / turnsAfter)
  const waves = new Float32Array(count)
  let wave = 0
  for (let i = 0; i < count * 2; i++) {
    wave = wave * memory + (random() + random() + random() - 1.5) * 2 * Math.sqrt(1 - memory ** 2)
    // the first round only warms up; near its end the second one goes back to where it began
    const back = Math.max(i - count * 2 + 6, 0) / 6
    if (i >= count) waves[i - count] = lerp(wave, waves[0], back)
  }
  return waves
}

function readWave(waves: Float32Array, hour: number) {
  const at = (hour / hoursOfYear) * waves.length
  const from = Math.floor(at)
  const share = at - from
  return lerp(waves[from % waves.length], waves[(from + 1) % waves.length], share * share * (3 - 2 * share))
}

/** Mean of the hours around each hour */
function smooth(values: Float32Array) {
  const half = Math.floor(blending / 2)
  return values.map((_, hour) => {
    let sum = 0
    for (let i = hour - half; i <= hour + half; i++) sum += values[(i + values.length) % values.length]
    return sum / (half * 2 + 1)
  })
}
