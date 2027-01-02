import { MathUtils } from 'three/webgpu'
import { approach } from './approach'
import { findBankHeight } from './find-bank-height'
import { findDepth } from './find-depth'
import { findSnowShare } from './find-snow-share'
import type { GroundState } from './ground-state'
import { mostFlood } from './most-flood'
import { readMarks } from './read-marks'
import { bank } from './snow-bank'
import type { SnowPack } from './snow-pack'
import { snowPlaceNames } from './snow-place-names'
import { snowPlaces } from './snow-places'
import type { Spell } from './spell'
import { stepBranches } from './step-branches'
import { stepGrime } from './step-grime'
import { stepPack, type PackWeather } from './step-pack'
import { stepRoadClear } from './step-road-clear'
import { thickIce } from './thick-ice'

type Ground = GroundState['ground']

const { smoothstep } = MathUtils
/** Millimetres of water per hour: the heaviest snowfall brings about 35 cm of new snow a day */
const heaviestSnow = 1.33
/** How wet the ground around puddles is at least */
const soaked = 0.85
const rainByStrength: [number, number][] = [[0, 0], [0.12, 0.3], [0.45, 2], [1, 12]]
/** Share of the hollows that rain keeps full, metres that it stands high, and how wet it makes the ground */
const puddlesByRain: [number, number][] = [[0, 0], [0.12, 0.15], [0.45, 0.38], [1, 0.75]]
const floodByRain: [number, number][] = [[0.5, 0], [1, 0.08]]
const wetnessByRain: [number, number][] = [[0, 0], [0.12, 0.7], [0.45, 1]]
/** Millimetres of water that fill dry soil, and share that seeps away in an hour, also below snow, where the soil is still frozen further down */
const soil = { full: 140, seeps: 0.01, belowSnow: 0.002 }
/** Water freezes to this many metres for the root of one day of one degree of frost: half of the value for still lakes */
const freezing = 0.0175
/** Strength of snowfall that people notice */
const noticed = 0.05
/** kg/m³ of snow that has just fallen */
const newSnow = 100
/** Metres of snow that halve the frost below them */
const blanket = 0.05

/** One spell passes over the ground, hour by hour. looseSoil says how easily mud forms at this time of the year; with depth the snow stays out of it, and open ground counts as covered by that many metres; hour is that of the day at its end */
export function passSpell({ state: { packs, ground, branches }, spell, looseSoil, depth, hour }: { state: GroundState; spell: Spell; looseSoil: number; depth?: number; hour?: number }) {
  if (depth === undefined) for (const name of snowPlaceNames) fillUp({ pack: packs[name], depth: Math.min(spell.snow * snowPlaces[name].catches, snowPlaces[name].holds.dry), pressed: snowPlaces[name].pressed })
  if (spell.puddles > ground.puddles) Object.assign(ground, { puddles: spell.puddles, wetness: Math.max(ground.wetness, soaked), mud: Math.max(ground.mud, findMud({ ground: { ...ground, puddles: spell.puddles, wetness: soaked }, temperature: spell.temperature, looseSoil })) })
  const share = findSnowShare(spell.temperature)
  const weather: PackWeather = { hours: 1, temperature: spell.temperature, wind: spell.wind, openSky: spell.openSky, snow: spell.precipitation * share * heaviestSnow, rain: readMarks(rainByStrength, spell.precipitation) * (1 - share) }
  for (let left = spell.hours; left > 1e-6; left -= 1) {
    // the part of an hour at the end brings only its share
    const part = Math.min(left, 1)
    const now = part === 1 ? weather : { ...weather, hours: part }
    let ran = now.rain * part
    if (depth === undefined) for (const name of snowPlaceNames) {
      const pack = packs[name]
      const result = stepPack({ pack, place: snowPlaces[name], weather: now })
      if (name === 'openGround') ran = result.ran
      if (name === 'drivenRoad') ground.bank += result.cleared * bank.width
      if (name === 'branch') stepBranches({ branches, depth: findDepth(pack), wind: spell.wind, temperature: spell.temperature })
    }
    const snow = depth ?? findDepth(packs.openGround)
    ground.grime = stepGrime({ ground, temperature: spell.temperature, snow, fallen: (weather.snow / newSnow) * part, part })
    stepRoadClear({ ground, temperature: spell.temperature, fallen: (weather.snow / newSnow) * part, part, hour: hour === undefined ? undefined : hour - left + part / 2 })
    ground.calmDays = spell.precipitation * share > noticed ? 0 : ground.calmDays + part / 24
    stepGround({ ground, spell, rain: spell.precipitation * (1 - share), ran, snow, looseSoil, part })
  }
}

/** Snow of some days ago, for weather that begins with some */
function fillUp({ pack, depth, pressed }: { pack: SnowPack; depth: number; pressed: number }) {
  const missing = depth - findDepth(pack)
  const density = 200
  if (missing > 0) pack.layers.push({ water: missing * density, liquid: 0, density: Math.max(density, pressed), crust: 0, old: 0 })
}

function stepGround({ ground, spell: { temperature, wind, openSky }, rain, ran, snow, looseSoil, part }: { ground: Ground; spell: Spell; rain: number; ran: number; snow: number; looseSoil: number; part: number }) {
  const isThawing = temperature > 0 && snow > 0
  const frozen = Math.min(ground.iceThickness / thickIce, 1)
  const drying = (0.25 + Math.min(Math.max(temperature, 0), 25) * 0.03 + Math.min(wind, 10) * 0.05 + openSky * 0.1) * (rain > 0 ? 0 : 1) * (1 - frozen * 0.97) * part
  const isFrozen = temperature < 0
  ground.soil = Math.min(ground.soil + ran / soil.full, 1) * (1 - (isFrozen ? 0 : (snow > 0 ? soil.belowSnow : soil.seeps) * part * (0.5 + drying)))
  // full soil lets more of the water stand
  const full = rain > 0 || isThawing ? smoothstep(ground.soil, 0.45, 1) : 0
  const byRain = Math.max(readMarks(puddlesByRain, rain), isThawing ? 0.55 : 0)
  ground.puddles = approach(ground.puddles, byRain + (1 - byRain) * full, 0.25 * part, ground.flood > 0 ? 0 : 0.018 * drying)
  // meltwater of deep snow stands on full soil as rain does
  const pours = Math.min(Math.max(rain / 0.45, ran / part / 2), 1)
  const flood = Math.min(readMarks(floodByRain, rain) + smoothstep(ground.soil, 0.7, 1) * 0.07 * pours, mostFlood)
  ground.flood = approach(ground.flood, flood, 0.03 * part, isFrozen ? 0 : 0.012 * part)
  const wet = Math.max(readMarks(wetnessByRain, rain), isThawing ? 0.9 : 0, ground.puddles * 0.5, ground.flood > 0 ? 1 : 0)
  ground.wetness = approach(ground.wetness, wet, part, 0.05 * drying)
  if (isFrozen && ground.wetness + ground.puddles > 0) ground.iceThickness = Math.sqrt(ground.iceThickness ** 2 + (freezing ** 2 * -temperature * part) / 24 / (1 + snow / blanket))
  else if (!isFrozen) ground.iceThickness = Math.max(ground.iceThickness - (0.0002 + 0.00025 * temperature + 0.0002 * rain * temperature) * part, 0)
  const hard = smoothstep(-temperature, 0, 4)
  const mud = findMud({ ground, temperature, looseSoil })
  ground.mud = approach(ground.mud, mud, 0.12 * part, Math.max(0.02 * drying, 0.15 * hard * part))
  if (rain > 0 || isThawing) ground.wetDays += part / 24
  // in frost, when ploughs are out, banks are carted away once they are high; they melt slowly
  if (temperature <= 0 && findBankHeight(ground.bank) > bank.from) ground.bank *= 1 - bank.hauled * part
  if (temperature > 0) ground.bank = Math.max(ground.bank - (bank.melts * temperature + rain * temperature * 0.05) * part, 0)
}

/** Wet ground comes loose until frost makes it hard */
function findMud({ ground: { wetness, puddles, soil }, temperature, looseSoil }: { ground: Ground; temperature: number; looseSoil: number }) {
  return Math.min((0.4 * wetness + 0.6 * Math.min(puddles / 0.4, 1) + 0.25 * soil) * looseSoil * (1 - smoothstep(-temperature, 0, 4)), 1)
}
