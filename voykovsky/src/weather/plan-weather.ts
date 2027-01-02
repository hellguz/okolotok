import { MathUtils } from 'three/webgpu'
import type { EnvironmentSettings } from '../environment/environment'
import { findDayOfYear } from '../environment/find-day-of-year'
import { findSunPosition } from '../environment/find-sun-position'
import { findAirborneSeeds } from './find-airborne-seeds'
import { findFallenLeaves } from './find-fallen-leaves'
import { findLooseSoil } from './find-loose-soil'
import { findSnowShare } from './find-snow-share'
import { findHourOfYear } from './find-hour-of-year'
import { findNowTemperature } from './find-now-temperature'
import { findSpells } from './find-spells'
import { findYearSpells } from './find-year-spells'
import { listByHand } from './list-by-hand'
import { localYear } from './local-year'
import type { GroundState } from './ground-state'
import { readMarks } from './read-marks'
import { resolveWeather } from './resolve-weather'
import { runSpells } from './run-spells'
import type { Spell } from './spell'
import type { WeatherByHand } from './weather-by-hand'
import type { WeatherPlan } from './weather-moment'

const { DEG2RAD, lerp, smoothstep } = MathUtils
/** Haze by strength of rain and of snowfall */
const rainHaze: [number, number][] = [[0, 0], [0.12, 0.0036], [0.45, 0.0034], [1, 0.006]]
const snowHaze: [number, number][] = [[0, 0], [0.45, 0.0022], [1, 0.024]]
/** Cold air is close to its dew point: least humidity by temperature */
const leastHumidity: [number, number][] = [[-2, 0.8], [5, 0.62], [15, 0.5]]
/** Metres of snow that slush set by hand needs to be in */
const underSlush = 0.04
/** Fog under an open sky is the shallow kind of clear, calm nights: haze above it, and how closed the clouds are from which on fog fills all of the air */
const shallowFog = { haze: 0.0007, from: 0.5, to: 0.9 }
/** Hours in which mist, fog and rain that is over still keep the ground wet */
const damp = 12
/** Days of rain or thaw in which leaves make two thirds of their way to mush */
const rotting = 12

/** Goals of the weather for some settings, and what their past leaves on the ground */
export function planWeather(settings: EnvironmentSettings): WeatherPlan {
  const { month, day, leavesAmount, dirtAmount, snowDirtAmount, fluffAmount, pollenAmount } = settings
  const { temperature, wind, windDirection, precipitation, snow, slush, ice, frost, water, mud, litter, fluff, pollen } = settings
  const byHand: WeatherByHand = { temperature, wind, windDirection, precipitation, snow, slush, ice, frost, water, mud, litter, fluff, pollen }
  const { kind } = resolveWeather(settings)
  const today = findDayOfYear({ month, day })
  const spells = findSpells(settings)
  const now = spells[spells.length - 1]
  const temperatureNow = findNowTemperature({ settings })
  const end = findEnd({ ...findRun({ settings, spells }), looseSoil: findLooseSoil(today), byHand, temperature: temperatureNow, hour: settings.hour })
  end.wetness = Math.max(end.wetness, kind.wetness * Math.min(damp / Math.max(now.hours, 1), 1))
  end.mud = Math.min(end.mud * dirtAmount, 1)
  const leaves = findFallenLeaves(today)
  const seeds = findAirborneSeeds(today)
  const air = findAir({ haze: kind.haze, mist: kind.mist, cloudCover: settings.cloudCover })
  const elevation = settings.manualSun ? settings.sunElevation : findSunPosition(settings).elevation
  return {
    temperature: temperatureNow,
    humidity: Math.max(kind.humidity, readMarks(leastHumidity, temperatureNow), now.precipitation > 0 ? 0.9 : 0),
    wind: now.wind,
    windDirection: windDirection === 'automatic' ? kind.windDirection : (windDirection + 90) * DEG2RAD,
    precipitation: now.precipitation,
    haze: now.precipitation > 0 ? lerp(readMarks(rainHaze, now.precipitation), readMarks(snowHaze, now.precipitation), findSnowShare(temperatureNow)) : air.haze,
    mist: air.mist,
    spells,
    end,
    litter: Math.min(leaves.litter * leavesAmount, 1),
    litterDecay: lerp(1, leaves.litterDecay, Math.exp(-end.wetDays / rotting)),
    fluff: Math.min(seeds.fluff * fluffAmount, 1),
    pollen: Math.min(seeds.pollen * pollenAmount, 1),
    snowDirt: snowDirtAmount,
    darkness: 1 - smoothstep(elevation, -2, 12),
    openSky: now.openSky,
    byHand,
  }
}

/** Without clouds the ground cools the air from below, so fog stays low */
function findAir({ haze, mist, cloudCover }: { haze: number; mist: number; cloudCover: number }) {
  if (mist === 0 || haze <= shallowFog.haze) return { haze, mist }
  const closed = smoothstep(cloudCover, shallowFog.from, shallowFog.to)
  return { haze: lerp(shallowFog.haze, haze, closed), mist: lerp(1, mist, closed) }
}

/** What has to be run through. Automatic weather goes on from what its year remembers, and only what was set by hand is run anew, from where the weather of now began */
function findRun({ settings, spells }: { settings: EnvironmentSettings; spells: Spell[] }): { spells: Spell[]; start?: GroundState } {
  const { month, day, hour, weather, days, temperature, precipitation, wind, windDirection, water } = settings
  if (weather !== 'automatic' || settings.spells !== '') return { spells }
  const until = findHourOfYear({ month, day, hour })
  if ([days, temperature, precipitation, wind, windDirection, water].every((value) => value === 'automatic')) return { spells: [], start: localYear.findGround(until) }
  const now = spells[spells.length - 1]
  if (listByHand(settings).includes('days')) return { spells: [now], start: localYear.findGround(until - now.hours) }
  const hours = days === 'automatic' ? now.hours : days * 24
  return { spells: findYearSpells({ settings, hours }), start: localYear.findGround(until - hours) }
}

/** Water set by hand stands there from the start and can freeze; snow set by hand falls until it is that deep, so that cars and roofs match the ground */
function findEnd({ spells, start, looseSoil, temperature, hour, byHand: { snow, slush, water } }: { spells: Spell[]; start?: GroundState; looseSoil: number; temperature: number; hour: number; byHand: WeatherByHand }) {
  const all = water === 'automatic' ? spells : spells.map((spell, i) => (i === spells.length - 1 ? { ...spell, puddles: Math.min(water * 2, 1) } : spell))
  if (snow !== 'automatic') return runSpells({ spells: all, start, temperature: start && temperature, looseSoil, hour, depth: snow })
  const end = runSpells({ spells: all, start, temperature: start && temperature, looseSoil, hour })
  const isTooThin = slush !== 'automatic' && slush > 0 && end.depths.openGround < underSlush
  return isTooThin ? runSpells({ spells: all, start, temperature: start && temperature, looseSoil, hour, depth: underSlush }) : end
}
