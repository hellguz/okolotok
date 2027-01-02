import { MathUtils } from 'three/webgpu'
import type { WeatherStores } from './weather-stores'

const { lerp, smoothstep } = MathUtils
/** Metres of snow between which cars stay where they are */
const deep = { from: 0.12, to: 0.45 }
/** Days without snowfall after which most of those who want to have dug out their car */
const patience = 3

/** Shares of parked cars, each with the ones before it: driven lately, dug out, scraped. Guesses: the deeper the snow, the fewer drive, and more dig from day to day once it has stopped */
export function findCarShares({ depths, calmDays }: WeatherStores) {
  const depth = smoothstep(depths.openGround, deep.from, deep.to)
  const calm = 1 - Math.exp(-calmDays / patience)
  const driven = lerp(0.24, 0.1 + 0.14 * calm, depth)
  const dug = driven + depth * (0.07 + 0.2 * calm)
  return { driven, dug, scraped: dug + lerp(0.14, 0.03, depth) }
}
