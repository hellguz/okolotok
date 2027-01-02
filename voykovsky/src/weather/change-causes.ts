import type { EnvironmentSettings } from '../environment/environment'
import { beginSpell } from './begin-spell'
import { findSpells } from './find-spells'
import { findAutomaticSettings } from './find-automatic-settings'
import { findWarmth } from './find-warmth'
import { keepByHand } from './keep-by-hand'
import { listByHand } from './list-by-hand'
import { mostSpells } from './most-spells'
import { resolveWeather } from './resolve-weather'
import type { WeatherCauses } from './weather-causes'
import { writeSpells } from './write-spells'

/** Days that new weather has lasted when it follows step by step on what was before */
const justBegun = 1 / 24

/** Settings for other weather. Another kind begins a new spell, and so does any change after time has passed; otherwise the spell of now changes */
export function changeCauses({ settings, causes, hasPassed }: { settings: EnvironmentSettings; causes: Partial<WeatherCauses>; hasPassed: boolean }): EnvironmentSettings {
  const { kind = settings.weather, cloudCover, cloudDensity, ...others } = causes
  const byHand = nameByHand({ settings, causes })
  if (causes.kind === 'automatic') return findAutomaticSettings({ ...settings, ...pickNumbers(causes), byHand })
  if (kind === 'automatic') return changeYear({ settings: { ...settings, ...pickNumbers(causes), byHand }, before: settings, hasPassed })
  const isOtherKind = kind !== settings.weather
  const isOnlyLength = Object.keys(causes).every((name) => name === 'days')
  const isNew = isOtherKind || (hasPassed && !isOnlyLength)
  const kept = isOtherKind ? keepByHand({ ...settings, warmth: 'automatic' }) : { ...settings, warmth: keepWarmth({ settings, causes }) }
  const next: EnvironmentSettings = { ...kept, byHand, weather: kind, ...(isNew && { spells: beginSpell(settings), days: isOtherKind ? 'automatic' : justBegun }), ...others }
  const usual = resolveWeather(settings).clouds
  const clouds = resolveWeather(next).clouds
  // clouds set by hand stay until another kind of weather brings its own
  next.cloudCover = pickCloud({ asked: cloudCover, usual: clouds.cloudCover, before: settings.cloudCover, isAutomatic: isOtherKind || settings.cloudCover === usual.cloudCover })
  next.cloudDensity = pickCloud({ asked: cloudDensity, usual: clouds.cloudDensity, before: settings.cloudDensity, isAutomatic: isOtherKind || settings.cloudDensity === usual.cloudDensity })
  if (!isOtherKind || next.spells === '') return next
  return { ...next, spells: addStart(next) }
}

/** Numbers over the automatic year; after time has passed they count from now on, and what was set before becomes part of the past */
function changeYear({ settings, before, hasPassed }: { settings: EnvironmentSettings; before: EnvironmentSettings; hasPassed: boolean }): EnvironmentSettings {
  const next = keepByHand(settings)
  if (listByHand(settings).includes('days')) return next
  if (!hasPassed) return { ...next, days: before.days }
  if (listByHand(before).length === 0 && before.spells === '') return { ...next, days: justBegun }
  return { ...next, spells: beginSpell(before), days: justBegun }
}

/** Which causes are set by hand after a change */
function nameByHand({ settings, causes }: { settings: EnvironmentSettings; causes: Partial<WeatherCauses> }) {
  const changed = Object.entries(causes)
  const kept = listByHand(settings).filter((name) => !(name in causes))
  return [...kept, ...changed.filter(([, value]) => value !== 'automatic').map(([name]) => name)].join()
}

/** Causes without the kind; clouds that are automatic come from the kind */
function pickNumbers({ kind, cloudCover, cloudDensity, ...others }: Partial<WeatherCauses>) {
  return { ...others, ...(typeof cloudCover === 'number' && { cloudCover }), ...(typeof cloudDensity === 'number' && { cloudDensity }) }
}

/** The temperature of a scenario is what automatic goes back to once somebody has changed it */
function keepWarmth({ settings, causes }: { settings: EnvironmentSettings; causes: Partial<WeatherCauses> }) {
  const isBorrowed = settings.temperature !== 'automatic' && !listByHand(settings).includes('temperature')
  return isBorrowed && causes.temperature !== undefined ? findWarmth(settings) : settings.warmth
}

function pickCloud({ asked, usual, before, isAutomatic }: { asked: number | 'automatic' | undefined; usual: number; before: number; isAutomatic: boolean }) {
  if (asked === undefined) return isAutomatic ? usual : before
  return asked === 'automatic' ? usual : asked
}

/** Kinds that stand for what lies there, as snow and after rain, bring it along; a thaw has to do with what is there */
function addStart(settings: EnvironmentSettings) {
  const start = findSpells({ ...settings, spells: '' })[0]
  const snow = start.temperature <= 0 ? start.snow : 0
  if (snow + start.puddles === 0) return settings.spells
  return `${settings.spells}_${writeSpells([{ ...start, snow, hours: 0 }])}`.split('_').slice(-mostSpells.count).join('_')
}
