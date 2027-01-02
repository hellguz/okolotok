import { loadingSteps } from './loading-steps'
import { localItems } from '../storage/place-items'

const key = 'loading seconds'
/** A step of no length at all would have no place on the line */
const shortest = 0.05

/** How long each step takes on this device, by its last start; the seconds of loading-steps.ts before the first one */
export function readStepSeconds(): number[] {
  const usual = loadingSteps.map(({ seconds }) => seconds)
  try {
    const kept: unknown = JSON.parse(localItems.getItem(key) ?? 'null')
    if (!Array.isArray(kept) || kept.length !== usual.length) return usual
    return usual.map((seconds, i) => Number.isFinite(kept[i]) ? Math.max(Number(kept[i]), shortest) : seconds)
  } catch {
    return usual
  }
}

/** A browser that keeps nothing just starts with the usual seconds again */
export function keepStepSeconds(seconds: number[]) {
  try {
    localItems.setItem(key, JSON.stringify(seconds.map((value) => Number(value.toFixed(2)))))
  } catch {
    // the next visit has the usual seconds
  }
}
