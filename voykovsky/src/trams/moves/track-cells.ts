import type { PathName } from './route-list'
import type { RailPlace, TrackPath } from './track-path'

/** Metres of track in a cell */
export const cellLength = 2
/** Two pieces of track are the same one within this distance and direction */
const [sameWithin, sameWay] = [1, 0.95]
/** Width of a tram and some air */
const clearance = 2.55
/** By how much the body of a long tram leaves its track in a curve: metres times radius */
const swing = 18
/** Nose and tail still swing out this many cells before and after a curve, about half a long tram */
const swingCells = 6
/** Side of the squares in which neighbours are looked for */
const square = 8
/** A tram is on a cell for at most this many seconds after others planned before it, so older entries need no look */
const longest = 2400

/** The cells of every way in order, and for each cell those that a tram on it touches */
export interface CellNeighbours { ways: Map<PathName, number[]>; near: number[][] }
interface Cell { x: number; z: number; east: number; south: number; bend: number; near: number[] }

/** The tracks of all ways, cut into pieces that one tram has to itself for a while. Ways share the pieces where they share the track */
export class TrackCells {
  /** The cells of every way in order */
  readonly ways = new Map<PathName, number[]>()
  private readonly cells: Cell[] = []
  private readonly squares = new Map<string, number[]>()
  /** From and to, in pairs, for every cell */
  private taken: number[][] = []

  constructor(paths: Map<PathName, TrackPath>) {
    for (const [name, path] of paths) this.ways.set(name, this.addWay(path))
    this.spreadBends()
    for (const [index, cell] of this.cells.entries()) for (const other of this.listAround(cell)) {
      const { x, z, bend } = this.cells[other]
      if (Math.hypot(x - cell.x, z - cell.z) < clearance + swing * (bend + cell.bend)) this.cells[index].near.push(other)
    }
  }

  get neighbours(): CellNeighbours {
    return { ways: this.ways, near: this.cells.map(({ near }) => near) }
  }

  clear() {
    this.taken = this.cells.map(() => [])
  }

  take({ cell, from, to }: { cell: number; from: number; to: number }) {
    this.taken[cell].push(from, to)
  }

  /** Seconds that a tram has to come later to find a cell and what touches it free */
  findDelay({ cell, from, to }: { cell: number; from: number; to: number }) {
    let delay = 0
    for (const other of this.cells[cell].near) {
      const spans = this.taken[other]
      for (let i = spans.length - 2; i >= 0 && spans[i + 1] > from - longest; i -= 2) {
        if (spans[i] < to && spans[i + 1] > from) delay = Math.max(delay, spans[i + 1] - from)
      }
    }
    return delay
  }

  private spreadBends() {
    const bends = this.cells.map(({ bend }) => bend)
    for (const way of this.ways.values()) for (const [i, index] of way.entries()) {
      for (const other of way.slice(Math.max(i - swingCells, 0), i + swingCells + 1)) this.cells[index].bend = Math.max(this.cells[index].bend, bends[other])
    }
  }

  private addWay(path: TrackPath) {
    const place: RailPlace = { x: 0, y: 0, z: 0, lean: 0, wire: 0, softY: 0, softLean: 0 }
    return Array.from({ length: Math.ceil(path.length / cellLength) }, (_, i) => {
      const metres = (i + 0.5) * cellLength
      path.place(metres, place)
      const { x, z } = place
      const heading = path.heading({ metres, reach: 1 })
      const [east, south] = [Math.cos(heading), Math.sin(heading)]
      const turn = path.heading({ metres: metres + 2, reach: 2 }) - path.heading({ metres: metres - 2, reach: 2 })
      const bend = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) / 4
      const same = this.listAround({ x, z }).find((other) => {
        const cell = this.cells[other]
        return Math.hypot(cell.x - x, cell.z - z) <= sameWithin && cell.east * east + cell.south * south > sameWay
      })
      if (same !== undefined) return same
      const index = this.cells.push({ x, z, east, south, bend, near: [] }) - 1
      const key = nameSquare({ x, z })
      this.squares.set(key, [...(this.squares.get(key) ?? []), index])
      return index
    })
  }

  private listAround({ x, z }: { x: number; z: number }) {
    const list: number[] = []
    for (const east of [-square, 0, square]) for (const south of [-square, 0, square]) list.push(...(this.squares.get(nameSquare({ x: x + east, z: z + south })) ?? []))
    return list
  }
}

function nameSquare({ x, z }: { x: number; z: number }) {
  return `${Math.floor(x / square)} ${Math.floor(z / square)}`
}
