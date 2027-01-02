import { approach } from './approach'
import { findSnowShare } from './find-snow-share'
import { readMarks } from './read-marks'
import type { WeatherMoment } from './weather-moment'

/** Change per second in fast motion: degrees, metres per second, shares and radians; rain swells slower than it stops */
const pace = { temperature: 4, wind: 1.5, humidity: 0.08, swell: 0.12, fade: 0.2, turn: 0.6 }
/** Seconds in which haze and mist make two thirds of their way */
const veil = 3
const turn = Math.PI * 2
/** Strong wind comes in bursts */
const gustsByWind: [number, number][] = [[0, 0], [2, 0.15], [6, 0.5], [12, 0.9], [20, 1]]

/** Temperature, air, wind and what falls move towards the plan */
export function stepDrivers(moment: WeatherMoment) {
  const { state, plan, seconds } = moment
  state.temperature = approach(state.temperature, plan.temperature, pace.temperature * seconds)
  state.humidity = approach(state.humidity, plan.humidity, pace.humidity * seconds)
  state.wind = approach(state.wind, plan.wind, pace.wind * seconds)
  state.gusts = readMarks(gustsByWind, state.wind)
  state.windDirection = turnTowards(state.windDirection, plan.windDirection, pace.turn * seconds)
  moment.precipitation = approach(moment.precipitation, plan.precipitation, pace.swell * seconds, pace.fade * seconds)
  const snowShare = findSnowShare(state.temperature)
  state.snowfall = moment.precipitation * snowShare
  state.rain = moment.precipitation * (1 - snowShare)
  state.haze = fadeTowards(state.haze, plan.haze, seconds)
  state.mist = fadeTowards(state.mist, plan.mist, seconds)
}

/** The short way round */
function turnTowards(angle: number, goal: number, step: number) {
  const away = ((((goal - angle) % turn) + turn * 1.5) % turn) - turn / 2
  return Math.abs(away) <= step ? goal : angle + Math.sign(away) * step
}

function fadeTowards(value: number, goal: number, seconds: number) {
  return Math.abs(goal - value) < 1e-5 ? goal : value + (goal - value) * (1 - Math.exp(-seconds / veil))
}
