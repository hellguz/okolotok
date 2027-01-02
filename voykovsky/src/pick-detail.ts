import { detailParts, type DetailPart } from './detail-parts'
import { localItems } from './storage/place-items'

export const detailSteps = ['finest', 'full', 'medium', 'light'] as const
export type DetailStep = (typeof detailSteps)[number]
export type DetailName = keyof typeof detailParts
/** Parts that somebody chose a step for; all others follow the level of the device */
export type ChosenDetail = Partial<Record<DetailName, DetailStep>>

const keys = { chosen: 'detail', lowered: 'detailLowered' }
/** In the address it gives all parts one step, for example ?detail=light */
const param = 'detail'

export const detailNames = Object.keys(detailParts).filter(isDetailName)

/** What was chosen in the address or the settings panel */
export function readDetail({ isKept }: { isKept: boolean }): ChosenDetail {
  const wanted = detailSteps.find((step) => step === new URLSearchParams(location.search).get(param))
  if (wanted) return sameForAll(wanted)
  return isKept ? readKept() : {}
}

/** The step of a part on a device of this level */
export function findDetailStep({ name, level, chosen }: { name: DetailName; level: string; chosen: ChosenDetail }): DetailStep {
  const part: DetailPart = detailParts[name]
  const step = chosen[name]
  if (step && stepsOf(name).includes(step)) return step
  if (level === 'phone') return 'light'
  return level === 'laptop' && part.medium ? 'medium' : 'full'
}

/** The steps that a part has */
export function stepsOf(name: DetailName): DetailStep[] {
  const part: DetailPart = detailParts[name]
  return detailSteps.filter((step) => step === 'full' || part[step] !== undefined)
}

/** Keeps it for the next start; live/live-detail.ts shows it on the running page */
export function keepDetail(chosen: ChosenDetail) {
  localItems.setItem(keys.chosen, JSON.stringify(chosen))
  localItems.removeItem(keys.lowered)
  const address = new URL(location.href)
  address.searchParams.delete(param)
  history.replaceState(history.state, '', address)
}

/** After a crash: all parts light at the next start. False if they are light already */
export function lowerDetail() {
  const chosen = readDetail({ isKept: true })
  if (detailNames.every((name) => findDetailStep({ name, level: 'phone', chosen }) === 'light')) return false
  keepDetail(sameForAll('light'))
  localItems.setItem(keys.lowered, findBuild())
  return true
}

/** A newer build may need less, so what a crash of an older one made light is tried in full again */
export function retryLowered() {
  const lowered = localItems.getItem(keys.lowered)
  if (lowered === null || lowered === findBuild()) return
  localItems.removeItem(keys.chosen)
  localItems.removeItem(keys.lowered)
}

/** The step of every part in one line, for the report of the speed test */
export function describeDetail({ level, chosen }: { level: string; chosen: ChosenDetail }) {
  const steps = detailNames.map((name) => `${name} ${findDetailStep({ name, level, chosen })}`)
  return `detail ${wasLowered() ? 'made light after a crash' : 'not lowered'}: ${steps.join(', ')}`
}

/** Whether a crash, and not the visitor, made the parts light */
export function wasLowered() {
  return localItems.getItem(keys.lowered) !== null
}

export function sameForAll(step: DetailStep): ChosenDetail {
  return Object.fromEntries(detailNames.map((name) => [name, step]))
}

function findBuild() {
  return document.querySelector<HTMLScriptElement>('script[type=module]')?.src ?? ''
}

function readKept(): ChosenDetail {
  const kept: unknown = JSON.parse(localItems.getItem(keys.chosen) ?? '{}')
  if (typeof kept !== 'object' || kept === null) return {}
  return Object.fromEntries(Object.entries(kept).filter(([name, step]) => isDetailName(name) && detailSteps.some((known) => known === step)))
}

function isDetailName(name: string): name is DetailName {
  return name in detailParts
}
