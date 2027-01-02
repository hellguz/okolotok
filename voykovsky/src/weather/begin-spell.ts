import type { EnvironmentSettings } from '../environment/environment'
import { findSpells } from './find-spells'
import { mostSpells } from './most-spells'
import { writeSpells } from './write-spells'

/** Makes the weather of some settings part of the past; gives the text for `spells`. Dry weather with nothing before it leaves nothing behind, and the oldest spells drop out of a full list */
export function beginSpell(settings: EnvironmentSettings) {
  const spells = findSpells(settings)
  const [{ precipitation, snow, puddles }] = spells
  if (spells.length === 1 && precipitation + snow + puddles === 0) return ''
  return writeSpells(spells.slice(-mostSpells.count))
}
