import { createGroundState } from './create-ground-state'
import { findBankHeight } from './find-bank-height'
import { findDepth } from './find-depth'
import type { GroundState } from './ground-state'
import { passSpell } from './pass-spell'
import { readMarks } from './read-marks'
import { bank } from './snow-bank'
import { snowPlaceNames } from './snow-place-names'
import { snowPlaces } from './snow-places'
import type { Spell } from './spell'
import { stepBranches } from './step-branches'
import { stepPack, type PackWeather } from './step-pack'
import { thickIce } from './thick-ice'
import type { WeatherStores } from './weather-stores'

/** Soaked share of trodden snow by temperature; salt and traffic begin a little below 0 °C */
const slushByTemperature: [number, number][] = [[-2, 0], [0, 0.35], [1.5, 0.75], [4, 1]]
/** Snow of this many metres on a crust hides it */
const hiding = 0.03

/** Works out what lies and stands on the ground after a list of spells, hour by hour, from bare dry ground or from what start remembers. With depth it snows on until open ground has that many metres; temperature is the one of now, if the last spell does not tell it, and hour that of the day */
export function runSpells({ spells, looseSoil, depth, start, hour, temperature = spells.at(-1)?.temperature ?? 0 }: { spells: Spell[]; looseSoil: number; depth?: number; start?: GroundState; hour?: number; temperature?: number }): WeatherStores {
  const state = createGroundState()
  if (start) Object.assign(state, structuredClone(depth === undefined ? start : { ground: start.ground }))
  let left = spells.reduce((sum, { hours }) => sum + hours, 0)
  for (const spell of spells) {
    left -= spell.hours
    passSpell({ state, spell, looseSoil, depth, hour: hour === undefined ? undefined : hour - left })
  }
  if (depth !== undefined && depth > 0) {
    Object.assign(state.ground, { calmDays: 0, grime: 0 })
    snowUntil({ state, depth, temperature: Math.min(temperature, -4) })
  }
  return summarize({ state, temperature })
}

/** Steady snowfall until open ground has the wanted depth, so that a depth set by hand looks right everywhere */
function snowUntil({ state: { packs, ground, branches }, depth, temperature }: { state: GroundState; depth: number; temperature: number }) {
  const weather: PackWeather = { hours: 1, temperature, wind: 1.5, openSky: 0, snow: 0.6, rain: 0 }
  while (findDepth(packs.openGround) < depth) for (const name of snowPlaceNames) {
    const pack = packs[name]
    const { cleared } = stepPack({ pack, place: snowPlaces[name], weather })
    if (name === 'drivenRoad') ground.bank += cleared * bank.width
    if (name === 'branch') stepBranches({ branches, depth: findDepth(pack), wind: weather.wind, temperature })
  }
}

function summarize({ state: { packs, ground, branches }, temperature }: { state: GroundState; temperature: number }): WeatherStores {
  const depths = { openGround: 0, drivenRoad: 0, troddenPath: 0, clearedPath: 0, flatRoof: 0, pitchedRoof: 0, carRoof: 0, carGlass: 0, carBonnet: 0, ledge: 0, branch: 0, bench: 0, fenceTop: 0 }
  const slid = { ...depths }
  for (const name of snowPlaceNames) {
    const pack = packs[name]
    depths[name] = findDepth(pack)
    slid[name] = pack.slid / 300
  }
  const { layers } = packs.openGround
  const look = { soaked: 0, old: 0, crust: 0 }
  let [above, freshSnow, water, isHidden] = [0, 0, 0, false]
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i]
    const thick = layer.water / layer.density
    // what lies deeper shows less
    const seen = Math.exp(-above / hiding) - Math.exp(-(above + thick) / hiding)
    look.soaked += seen * Math.max(Math.min(layer.liquid / (layer.water * 0.09), 1), layer.crust)
    look.old += seen * layer.old
    look.crust += seen * layer.crust
    isHidden ||= layer.crust > 0.3
    if (!isHidden) freshSnow += thick
    above += thick
    water += layer.water
  }
  const shown = 1 - Math.exp(-above / hiding) || 1
  // heaps that outlast the snow of the lawns are old
  const snowAge = layers.length === 0 && ground.bank > 0 ? 1 : look.old / shown
  const slush = layers.length === 0 ? 0 : Math.max(Math.min(look.soaked / shown, 1), readMarks(slushByTemperature, temperature))
  const { wetness, puddles, flood, iceThickness, mud, soil, wetDays, calmDays, grime, avenueClear, streetClear } = ground
  const ice = wetness + puddles > 0 ? Math.min(iceThickness / thickIce, 1) : 0
  return { depths, slid, branchLimit: branches.limit, bank: findBankHeight(ground.bank), slush, snowAge, crust: look.crust / shown, freshSnow, density: above > 0 ? water / above : 0, wetness, puddles, flood, ice, iceThickness, mud, soil, wetDays, calmDays, grime, avenueClear, streetClear }
}
