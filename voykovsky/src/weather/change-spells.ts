import type { EnvironmentSettings } from '../environment/environment'
import { findSpells } from './find-spells'
import type { Spell } from './spell'
import { writeSpells } from './write-spells'

/** Settings for another past; the last spell of the list becomes the weather of now */
export function changeSpells({ settings, spells }: { settings: EnvironmentSettings; spells: Spell[] }): EnvironmentSettings {
  if (spells.length === 0) throw new Error('The list needs at least the weather of now')
  const now = spells[spells.length - 1]
  // what lay there at the beginning is a spell of its own once it is not the first any more
  const start = now.snow + now.puddles > 0 ? [{ ...now, hours: 0 }] : []
  const past = writeSpells([...spells.slice(0, -1), ...start])
  if (isSame(now, findSpells(settings).at(-1))) return { ...settings, spells: past }
  return { ...settings, spells: past, weather: 'clear', byHand: 'temperature,precipitation,wind,windDirection,days', temperature: now.temperature, precipitation: now.precipitation, wind: now.wind, windDirection: now.windFrom, days: now.hours / 24, ...findClouds(now.openSky) }
}

function isSame(a: Spell, b: Spell | undefined) {
  return b !== undefined && writeSpells([a]) === writeSpells([b])
}

/** Clouds that leave this much of the sky open: turns the smoothstep of find-spells.ts around */
function findClouds(openSky: number) {
  if (openSky >= 1) return { cloudCover: 0.28, cloudDensity: 0.3 }
  return { cloudCover: 0.5 + 0.45 * (0.5 - Math.sin(Math.asin(2 * openSky - 1) / 3)), cloudDensity: 0.5 }
}
