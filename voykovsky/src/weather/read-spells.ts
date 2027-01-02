import { mostSpells } from './most-spells'
import type { Spell } from './spell'

/** Smallest and largest value of each part, in the order of the text */
const ranges: [keyof Spell, number, number][] = [['hours', 0, mostSpells.hours], ['temperature', -40, 45], ['precipitation', 0, 1], ['wind', 0, 40], ['windFrom', 0, 360], ['openSky', 0, 1], ['snow', 0, 2], ['puddles', 0, 1]]

/** Spells from the text that writeSpells() makes: parts of a spell with commas between them, spells with _ between them; missing parts at the end are 0, as in 72,-8,0.45_6,2,0.45_24,-5,0.45 */
export function readSpells(text: string): Spell[] {
  if (text === '') return []
  const spells = text.split('_').map(readSpell)
  if (spells.length > mostSpells.count) throw new Error(`At most ${mostSpells.count} spells fit into the past, not ${spells.length}`)
  return spells
}

function readSpell(text: string): Spell {
  const parts = text.split(',')
  if (parts.length > ranges.length) throw new Error(`A spell has at most ${ranges.length} parts: ${text}`)
  const spell: Spell = { hours: 0, temperature: 0, precipitation: 0, wind: 0, windFrom: 0, openSky: 0, snow: 0, puddles: 0 }
  parts.forEach((part, i) => {
    const [name, from, to] = ranges[i]
    const value = Number(part)
    if (part === '' || !(value >= from && value <= to)) throw new Error(`${name} of a spell goes from ${from} to ${to}, not ${part}`)
    spell[name] = value
  })
  return spell
}
