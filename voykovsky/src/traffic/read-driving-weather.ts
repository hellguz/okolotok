import type { DrivingWeather } from './driving-weather'

const dry: DrivingWeather = { pace: 1, braking: 1.9, grip: 7, thrust: 1.7, sideways: 2.1, headway: 1.25, slide: 0 }
const wet: DrivingWeather = { pace: 0.93, braking: 1.6, grip: 5, thrust: 1.5, sideways: 1.7, headway: 1.6, slide: 0 }
const slush: DrivingWeather = { pace: 0.8, braking: 1.2, grip: 3.2, thrust: 1.15, sideways: 1.25, headway: 2, slide: 0.15 }
const snow: DrivingWeather = { pace: 0.66, braking: 1, grip: 2.5, thrust: 0.95, sideways: 1, headway: 2.4, slide: 0.4 }
const ice: DrivingWeather = { pace: 0.55, braking: 0.75, grip: 1.7, thrust: 0.7, sideways: 0.7, headway: 2.8, slide: 1 }

/** What the road is like: water 0 to 1, slush 0 to 1, metres of snow between the ruts, ice 0 to 1, and how far one sees */
export interface RoadWeather { wetness: number; slush: number; snow: number; ice: number; fog: number }

/** Mixes the five kinds of road into one way of driving */
export function readDrivingWeather({ road, into }: { road: RoadWeather; into: DrivingWeather }) {
  const slushy = Math.min(road.slush, 1)
  const snowy = Math.min(road.snow / 0.07, 1)
  into.pace = mix({ road, slushy, snowy, key: 'pace' }) * (1 - 0.25 * road.fog)
  into.braking = mix({ road, slushy, snowy, key: 'braking' })
  into.grip = mix({ road, slushy, snowy, key: 'grip' })
  into.thrust = mix({ road, slushy, snowy, key: 'thrust' })
  into.sideways = mix({ road, slushy, snowy, key: 'sideways' })
  into.headway = mix({ road, slushy, snowy, key: 'headway' })
  into.slide = mix({ road, slushy, snowy, key: 'slide' })
}

function mix({ road, slushy, snowy, key }: { road: RoadWeather; slushy: number; snowy: number; key: keyof DrivingWeather }) {
  let value = dry[key] + (wet[key] - dry[key]) * Math.min(road.wetness, 1)
  value += (slush[key] - value) * slushy
  value += (snow[key] - value) * snowy
  return value + (ice[key] - value) * Math.min(road.ice, 1)
}
