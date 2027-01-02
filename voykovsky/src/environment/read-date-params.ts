import { config } from '../config'
import { findSceneSettings } from '../weather/find-scene-settings'
import { readSpells } from '../weather/read-spells'
import { amountSliders } from '../weather/weather-amounts'
import { resolveWeather } from '../weather/resolve-weather'
import { weatherSliders, type WeatherByHand } from '../weather/weather-by-hand'
import { causeSliders } from '../weather/weather-causes'
import { weatherScenes } from '../weather/weather-scenes'
import type { EnvironmentSettings } from './environment'

const causes = ['kind', ...causeSliders.map(({ name }) => name)] as const
const leafStates = ['by date', 'none', 'opening', 'full']

/** Settings from the address of the page: date=2020-03-08 (the year does not matter), hour=11.5, leaves=none, opening, full or by date, weather=snow or another name from weather/weather-kinds.ts, and temperature=-5, wind=8 or another slider from weather/weather-by-hand.ts, weather-causes.ts or weather-amounts.ts. spells=72,-8,0.45_6,2,0.45 is the weather before that, see weather/read-spells.ts, and days=1 says how long the last one has lasted. weather=automatic is the one of the year, warmth=3 is that many degrees above the usual, and byHand=wind,kind names what was set by hand, or none */
export function readDateParams(params: URLSearchParams): Partial<EnvironmentSettings> {
  const [date, hour, leaves, weather] = ['date', 'hour', 'leaves', 'weather'].map((name) => params.get(name))
  const byHand = readByHand(params)
  const isRainy = typeof byHand.precipitation === 'number' && byHand.precipitation > 0
  const chosen: Partial<EnvironmentSettings> = { ...(date !== null && readDate(date)), ...(hour !== null && { hour: readNumber({ text: hour, from: 0, to: 24 }) }), ...(leaves !== null && { leaves: readLeaves(leaves) }), ...(weather !== null && { weather }), ...byHand }
  const { clouds } = resolveWeather({ ...config.environment, ...chosen })
  const settings = { ...chosen, ...((weather !== null || isRainy) && clouds), ...readPast(params) }
  return { ...settings, byHand: readNames({ text: params.get('byHand'), settings, clouds }) }
}

/** Only what the address names */
function readByHand(params: URLSearchParams) {
  const byHand: Partial<WeatherByHand> = {}
  for (const { name, from, to } of weatherSliders) {
    const text = params.get(name)
    if (text !== null) byHand[name] = text === 'automatic' ? text : readNumber({ text, from, to })
  }
  return byHand
}

/** The time before, how long it has been like this, clouds and amounts */
function readPast(params: URLSearchParams) {
  const past: Partial<EnvironmentSettings> = {}
  for (const { name, from, to } of [...causeSliders, ...amountSliders]) {
    const text = params.get(name)
    if (text === null || text === 'automatic' || name === 'temperature' || name === 'precipitation' || name === 'wind' || name === 'windDirection') continue
    past[name] = readNumber({ text, from, to })
  }
  const warmth = params.get('warmth')
  if (warmth !== null && warmth !== 'automatic') past.warmth = readNumber({ text: warmth, from: -60, to: 60 })
  const spells = params.get('spells')
  if (spells === null) return past
  // complains about mistakes at the start
  readSpells(spells)
  return { ...past, spells }
}

/** Addresses from before the automatic year do not say what was set by hand: everything they name, unless they show a scene */
function readNames({ text, settings, clouds }: { text: string | null; settings: Partial<EnvironmentSettings>; clouds: { cloudCover: number; cloudDensity: number } }) {
  if (text === 'none') return ''
  const names = text === null ? causes.filter((name) => isNamed({ name, settings, clouds })) : text.split(',')
  const wrong = names.find((name) => !causes.some((cause) => cause === name))
  if (wrong !== undefined) throw new Error(`byHand can name ${causes.join(', ')}, not ${wrong}`)
  if (text !== null) return names.join()
  const all = { ...config.environment, ...settings }
  const isScene = Object.values(weatherScenes).some((scene) => Object.entries(findSceneSettings(scene)).every(([name, value]) => Reflect.get(all, name) === value))
  return isScene ? '' : names.join()
}

function isNamed({ name, settings, clouds }: { name: (typeof causes)[number]; settings: Partial<EnvironmentSettings>; clouds: { cloudCover: number; cloudDensity: number } }) {
  if (name === 'kind') return settings.weather !== undefined && settings.weather !== 'automatic'
  if (name === 'cloudCover' || name === 'cloudDensity') return settings[name] !== undefined && settings[name] !== clouds[name]
  return typeof settings[name] === 'number'
}

function readDate(text: string) {
  const parts = /^(?:\d{4}-)?(\d{1,2})-(\d{1,2})$/.exec(text)
  if (!parts) throw new Error(`Write the date like 2020-03-08, not ${text}`)
  return { month: readNumber({ text: parts[1], from: 1, to: 12 }), day: readNumber({ text: parts[2], from: 1, to: 31 }) }
}

function readNumber({ text, from, to }: { text: string; from: number; to: number }) {
  const value = Number(text)
  if (text === '' || !(value >= from && value <= to)) throw new Error(`${text} is not a number from ${from} to ${to}`)
  return value
}

function readLeaves(text: string) {
  if (!leafStates.includes(text)) throw new Error(`Leaves can be ${leafStates.join(', ')}, not ${text}`)
  return text
}
