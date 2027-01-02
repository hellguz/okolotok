import type { TramKinds } from './trams/moves/plan-day'
import { localItems } from './storage/place-items'

const key = 'tramKinds'

/** The trams chosen in the settings panel, if any */
export function readTramKinds(): TramKinds | undefined {
  const wanted = localItems.getItem(key)
  return wanted === 'modern' || wanted === 'old' || wanted === 'both' ? wanted : undefined
}

export function keepTramKinds(kinds: TramKinds) {
  localItems.setItem(key, kinds)
}
