import type { WebGPURenderer } from 'three/webgpu'
import { timeGraphicsChip } from './rendering/time-graphics-chip'
import { localItems } from './storage/place-items'

/** Levels of detail that a computer can have; phones have their own */
export const levels = ['automatic', 'strong', 'laptop'] as const
export type Level = (typeof levels)[number]

/** Milliseconds for the fixed load above which a chip counts as a laptop's */
const laptopFrom = 1.2
const key = 'level'
/** What the last timing of this chip has given, as timing it again holds up every start */
const timedKey = 'chip time'
/** Milliseconds after which a chip is timed again, as another program may have disturbed the last time */
const timedFor = 7 * 86400000

/** The level asked for in the address or the settings panel, otherwise the one that a short timing suggests; chip is the family of the chip */
export async function pickLevel({ renderer, isFixed, chip }: { renderer: WebGPURenderer; isFixed: boolean; chip: string }): Promise<{ level: Level; time?: number }> {
  const wanted = readWantedLevel()
  if (wanted !== 'automatic') return { level: wanted }
  // measuring and picture scripts must always get the same level
  if (isFixed) return { level: 'strong' }
  const time = readTime(chip) ?? await timeGraphicsChip(renderer)
  if (time !== undefined && readTime(chip) === undefined) localItems.setItem(timedKey, JSON.stringify({ chip, time, at: Date.now() }))
  return { level: time !== undefined && time > laptopFrom ? 'laptop' : 'strong', time }
}

export function readWantedLevel(): Level {
  const wanted = new URLSearchParams(location.search).get('level') ?? localItems.getItem(key)
  return levels.find((level) => level === wanted) ?? 'automatic'
}

/** Keeps it for the next start, also against what the address says; pickLevel() then finds the level for the running page */
export function keepLevel(level: Level) {
  localItems.setItem(key, level)
  const address = new URL(location.href)
  address.searchParams.delete('level')
  history.replaceState(history.state, '', address)
}

/** Undefined for another chip, for an old timing and for one that this page did not write */
function readTime(chip: string): number | undefined {
  const kept: { chip?: string; time?: number; at?: number } | null = JSON.parse(localItems.getItem(timedKey) ?? 'null')
  if (kept?.chip !== chip || Date.now() - (kept.at ?? 0) > timedFor) return undefined
  return kept.time
}
