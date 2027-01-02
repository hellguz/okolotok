import { createRandom } from '../../geometry/create-random'
import { listPassages, type Passage } from './list-passages'
import { nameTimes } from './name-times'
import { lastStop, routePaths, tramLines, type PathName, type TramLine } from './route-list'
import type { RunTimes } from './run-times'
import type { TrackCells } from './track-cells'

export type TramKindName = 'modern' | 'old'
export type TramKinds = TramKindName | 'both'
/** One tram from its appearance to its disappearance. All times are seconds of the day; leaves[0] is its entry, the others its departures from the stops */
export interface TramRun { id: number; line: number; kind: TramKindName; path: PathName; leaves: number[]; arrives: number[] }

/** Hours of the first and last entry. Guess: route 27 is known to run from 6:00 to 23:32, others from 5:30 */
const service = { from: 5.3, to: 23.8 }
/** Minutes between two trams of a line until some hour. Guess after reports of 8 minutes on lines 23, 28, 30 and 31 */
const headways: [number, number][] = [[6.5, 12], [10, 8], [16, 10], [20, 8], [22, 12], [24, 18]]
/** Seconds at a stop, and at the end of a line */
const waits = { usual: [20, 32], last: [45, 80] }
/** Seconds that a cell is kept free before a tram arrives and after it has left */
const [before, after] = [6, 3]
/** Seconds that a tram may be held at a stop, or let in later, so that others can pass */
const [longestHold, latestEntry] = [75, 330]
/** Share of old trams while both run. Guess: they were being replaced */
const oldShare = 0.35

interface Tables { times: Map<string, RunTimes>; cells: TrackCells }

/** All trams of a day in the order of their entries: every line at its interval, held back wherever two would come too close */
export function planDay({ kinds, tables, seed = 7 }: { kinds: TramKinds; tables: Tables; seed?: number }): TramRun[] {
  const { cells } = tables
  cells.clear()
  const random = createRandom(seed)
  const passages = new Map<RunTimes, Passage[]>()
  const wishes = tramLines.flatMap((line, index) => listEntries(line).map((entry) => ({ line: index, entry: entry + random() * 40, isOld: random() < oldShare, waits: listWaits({ line, random }) })))
  wishes.sort((a, b) => a.entry - b.entry)
  const runs: TramRun[] = []
  for (const { line, entry, isOld, waits: wanted } of wishes) {
    const { path } = tramLines[line]
    const kind = kinds === 'both' ? (isOld ? 'old' : 'modern') : kinds
    const times = tables.times.get(nameTimes({ kind, path }))
    const way = cells.ways.get(path)
    if (!times || !way) throw new Error(`There are no times for ${kind} trams on ${path}`)
    const list = passages.get(times) ?? listPassages({ times, way })
    passages.set(times, list)
    const leaves = findRoom({ times, passages: list, cells, entry, waits: wanted })
    // no room at all: this tram falls out, as it happens
    if (!leaves) continue
    const arrives = leaves.map((time, i) => time + times.legs[i].duration)
    for (const { cell, enterLeg, enter, leaveLeg, leave } of list) cells.take({ cell, from: leaves[enterLeg] + enter - before, to: leaves[leaveLeg] + leave + after })
    runs.push({ id: runs.length + 1, line, kind, path, leaves, arrives })
  }
  return runs.sort((a, b) => a.leaves[0] - b.leaves[0])
}

function listEntries({ shift }: TramLine) {
  const entries: number[] = []
  let hour = service.from + shift / 60
  while (hour < service.to) {
    entries.push(hour * 3600)
    const headway = headways.find(([until]) => hour < until)
    if (!headway) break
    hour += headway[1] / 60
  }
  return entries
}

function listWaits({ line: { path }, random }: { line: TramLine; random: () => number }) {
  const { from, to, stops } = routePaths[path]
  return stops.map(({ name }) => {
    const [least, most] = from === to && name === lastStop ? waits.last : waits.usual
    return Math.round(least + random() * (most - least))
  })
}

/** Entry and departures that keep clear of all trams planned before */
function findRoom({ times, passages, cells, entry, waits }: { times: RunTimes; passages: Passage[]; cells: TrackCells; entry: number; waits: number[] }) {
  let late = 0
  while (late <= latestEntry) {
    const leaves: number[] = []
    let delay = 0
    for (let leg = 0; leg < times.legs.length && delay === 0; leg++) {
      const earliest = leg === 0 ? entry + late : leaves[leg - 1] + times.legs[leg - 1].duration + waits[leg - 1]
      let hold = 0
      leaves.push(earliest)
      delay = findLegDelay({ times, passages, cells, leaves, waits })
      while (leg > 0 && delay > 0 && hold + delay <= longestHold) {
        hold += delay
        leaves[leg] = earliest + hold
        delay = findLegDelay({ times, passages, cells, leaves, waits })
      }
    }
    if (delay === 0) return leaves
    late += Math.max(Math.min(delay, 60), 5)
  }
  return undefined
}

/** Seconds by which the last of the given departures has to be later at least, as far as one look can tell; 0 when all is free */
function findLegDelay({ times, passages, cells, leaves, waits }: { times: RunTimes; passages: Passage[]; cells: TrackCells; leaves: number[]; waits: number[] }) {
  const leg = leaves.length - 1
  const arrival = leaves[leg] + times.legs[leg].duration
  let most = 0
  for (const { cell, enterLeg, enter, leaveLeg, leave } of passages) {
    if (enterLeg > leg || leaveLeg < leg) continue
    const from = leaves[enterLeg] + enter - before
    const to = (leaveLeg > leg ? arrival + waits[leg] : leaves[leg] + leave) + after
    most = Math.max(most, cells.findDelay({ cell, from, to }))
  }
  return most > 0 ? most + 0.5 : 0
}
