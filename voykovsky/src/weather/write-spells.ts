import type { Spell } from './spell'

/** Text for the settings and the address of the page, see readSpells() */
export function writeSpells(spells: Spell[]) {
  return spells.map(({ hours, temperature, precipitation, wind, windFrom, openSky, snow, puddles }) => [hours, temperature, precipitation, wind, windFrom, openSky, snow, puddles].map((value) => Math.round(value * 10000) / 10000).join()).join('_')
}
