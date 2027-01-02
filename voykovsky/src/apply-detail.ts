import { config } from './config'
import { detailParts, type DetailPart } from './detail-parts'
import { detailNames, findDetailStep, type ChosenDetail } from './pick-detail'

/** The config before any level or choice changed it */
const full = structuredClone(config)

/** Gives every part of the picture the chosen step, or the one of the level: phone, laptop or strong */
export function applyDetail({ level, chosen }: { level: string; chosen: ChosenDetail }) {
  for (const name of detailNames) {
    const part: DetailPart = detailParts[name]
    // what another step changed goes back first
    for (const values of [part.finest, part.medium, part.light]) for (const [section, entries] of Object.entries(values ?? {})) Object.assign(Reflect.get(config, section), pickFull({ section, keys: Object.keys(entries) }))
    const step = findDetailStep({ name, level, chosen })
    if (step === 'full') continue
    for (const [section, values] of Object.entries(part[step] ?? {})) Object.assign(Reflect.get(config, section), values)
  }
}

function pickFull({ section, keys }: { section: string; keys: string[] }) {
  const values = Reflect.get(full, section)
  return structuredClone(Object.fromEntries(keys.map((key) => [key, Reflect.get(values, key)])))
}
