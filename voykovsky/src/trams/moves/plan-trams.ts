import type { Area } from '../../world/area'
import { createLegs } from './create-legs'
import { createWays } from './create-ways'
import { nameTimes } from './name-times'
import { planDay, type TramKindName, type TramKinds, type TramRun } from './plan-day'
import { routePaths, type PathName } from './route-list'
import { RunTimes, type Leg } from './run-times'
import { TrackCells, type CellNeighbours } from './track-cells'
import { TrackPath, type Way } from './track-path'

/** Metres of every type of tram, from bumper to bumper */
export type TramLengths = Record<TramKindName, number>
/** Everything that is worked out before trams can run: their ways, their times on them under nameTimes(), the runs of the day, and the pieces of track that only one tram may have at a time */
export interface TramDay { ways: Map<PathName, Way>; legs: Map<string, Leg[]>; runs: TramRun[]; cells: CellNeighbours; isSlippery: boolean }

/** The day of all trams. It takes some tenths of a second, so it belongs in a worker; with the ways of an earlier day it needs no area */
export function planTrams({ area, ways: known, kinds, lengths, isSlippery }: { area?: Area; ways?: Map<PathName, Way>; kinds: TramKinds; lengths: TramLengths; isSlippery: boolean }): TramDay {
  const ways = known ?? (area && createWays(area))
  if (!ways) throw new Error('Trams need the area or the ways of an earlier day')
  const paths = new Map([...ways].map(([name, way]) => [name, new TrackPath(way)]))
  const legs = new Map<string, Leg[]>()
  const used: TramKindName[] = kinds === 'both' ? ['modern', 'old'] : [kinds]
  for (const [name, path] of paths) for (const kind of used) legs.set(nameTimes({ kind, path: name }), createLegs({ path, stops: routePaths[name].stops, length: lengths[kind], isSlippery }))
  const times = new Map([...legs].map(([name, list]) => [name, new RunTimes(list)]))
  const cells = new TrackCells(paths)
  return { ways, legs, runs: planDay({ kinds, tables: { times, cells } }), cells: cells.neighbours, isSlippery }
}
