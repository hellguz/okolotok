import { finnishWords } from './finnish-words'
import { germanWords } from './german-words'
import { local } from './local'
import { townWords } from './town-words'

const tables: Record<typeof local.words, ReadonlyMap<string, string>> = { moscow: new Map(), town: new Map(Object.entries(townWords)), german: new Map(Object.entries(germanWords)), finnish: new Map(Object.entries(finnishWords)) }

/** Text of a poster, bill or sign as the place that is shown would write it; texts without an entry fit everywhere */
export function findWord(text: string) {
  return tables[local.words].get(text) ?? text
}
