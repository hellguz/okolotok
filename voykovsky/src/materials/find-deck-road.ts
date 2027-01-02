import type { Area, Point2 } from '../world/area'

/** The avenue on its bridge, whose lanes run straight: across is the way over the road, lanes are metres along it to the middles of the lanes, edges those to the rims of the asphalt; from is where the bridge begins in the south direction, and above the height over which things lie on it, not on the street below */
export interface DeckRoad { across: Point2; lanes: number[]; edges: [number, number]; from: number; above: number }

/** Metres between two lines of paint that belong to one lane, at least, and what paint of one line strays at most */
const [narrowest, stray] = [2.4, 1]
/** Metres of the asphalt outside of its last lines */
const verge = 1.7

/** Reads the lanes of the avenue on its bridge from the lines painted there; undefined where the area has no such bridge */
export function findDeckRoad({ street: { decks, deckMarks } }: Area): DeckRoad | undefined {
  const deck = decks.find(({ kind }) => kind === 'avenue')
  if (!deck) return undefined
  const [first, last] = [deck.sections[0], deck.sections[deck.sections.length - 1]]
  const [east, south] = [last[0] - first[0], last[1] - first[1]]
  const length = Math.hypot(east, south)
  const across: Point2 = [south / length, -east / length]
  const measure = (x: number, z: number) => x * across[0] + z * across[1]
  // the first line of each group of marks that lie one behind the other
  const lines = deckMarks.filter(([, z]) => z > first[1]).map(([x, z]) => measure(x, z)).sort((a, b) => a - b).filter((place, i, all) => i === 0 || place - all[i - 1] > stray)
  if (lines.length < 2) throw new Error('The bridge of the avenue has no lines')
  const middle = measure((first[0] + first[2]) / 2, first[1])
  // the barrier stands between the two lines in the middle
  const lanes = lines.slice(1).flatMap((line, i) => (line - lines[i] < narrowest || (lines[i] < middle && line > middle) ? [] : [(line + lines[i]) / 2]))
  return { across, lanes, edges: [lines[0] - verge, lines[lines.length - 1] + verge], from: first[1], above: first[4] - 1 }
}
