import { listPassages, type Passage } from './list-passages'
import { nameTimes } from './name-times'
import type { TramRun } from './plan-day'
import type { RunTimes } from './run-times'
import type { RunningTram } from './running-trams'
import type { CellNeighbours } from './track-cells'

/** Pieces of track that one tram may enter only after another has left them: seconds of the day in the plans of both, and the metres of its middle there */
interface Order { enters: number[]; leaves: number[]; metres: number[] }

/** Seconds of difference between two delays from which their order has to be watched; the plan keeps 9 */
const watched = 2

/** Keeps the order of the plan when a tram is late: nobody enters a piece of track before the tram that was to be there earlier has left it */
export class TrackQueue {
  /** Whether any tram is behind its plan by more than the plan bears */
  isAnyLate = false
  private readonly orders = new Map<string, Order>()
  private readonly passages = new Map<string, Passage[]>()
  /** For every way the numbers of its passages by their cell */
  private readonly byCell = new Map<string, Map<number, number[]>>()
  private readonly cells: CellNeighbours
  private readonly times: Map<string, RunTimes>

  constructor({ cells, times }: { cells: CellNeighbours; times: Map<string, RunTimes> }) {
    this.cells = cells
    this.times = times
  }

  /** Takes note of a delay in seconds */
  note(late: number) {
    if (late > watched) this.isAnyLate = true
  }

  /** Metres until the nose of a tram gets to track that a later one still needs; Infinity if there is none */
  findRoom({ tram, list, seconds }: { tram: RunningTram; list: RunningTram[]; seconds: number }) {
    let room = Infinity
    let latest = 0
    for (const other of list) {
      latest = Math.max(latest, seconds - other.own)
      if (other === tram || tram.own - other.own < watched) continue
      const { enters, leaves, metres } = this.orderOf({ run: tram.run, other: other.run })
      for (let i = 0; i < enters.length; i++) {
        if (enters[i] <= tram.own || leaves[i] <= other.own) continue
        room = Math.min(room, metres[i] - tram.moment.metres)
        break
      }
    }
    if (latest <= watched) {
      this.isAnyLate = false
      this.orders.clear()
    }
    return room
  }

  private orderOf({ run, other }: { run: TramRun; other: TramRun }) {
    const key = `${run.id} ${other.id}`
    const known = this.orders.get(key)
    if (known) return known
    const order: Order = { enters: [], leaves: [], metres: [] }
    const [own, theirs] = [this.passagesOf(run), this.passagesOf(other)]
    const byCell = this.byCell.get(nameTimes(other))
    const times = this.times.get(nameTimes(run))
    if (!byCell || !times) throw new Error('A way has no cells')
    for (const { cell, enterLeg, enter } of own) {
      const enters = run.leaves[enterLeg] + enter
      let latest = -Infinity
      for (const near of this.cells.near[cell]) for (const index of byCell.get(near) ?? []) {
        const { leaveLeg, leave } = theirs[index]
        const left = other.leaves[leaveLeg] + leave
        if (left <= enters) latest = Math.max(latest, left)
      }
      if (latest === -Infinity) continue
      order.enters.push(enters)
      order.leaves.push(latest)
      order.metres.push(times.placeAt({ leg: enterLeg, seconds: enter }))
    }
    this.orders.set(key, order)
    return order
  }

  private passagesOf(run: TramRun) {
    const name = nameTimes(run)
    const known = this.passages.get(name)
    if (known) return known
    const times = this.times.get(name)
    const way = this.cells.ways.get(run.path)
    if (!times || !way) throw new Error(`There is no way ${name}`)
    const list = listPassages({ times, way })
    const byCell = new Map<number, number[]>()
    list.forEach(({ cell }, i) => byCell.set(cell, [...(byCell.get(cell) ?? []), i]))
    this.passages.set(name, list)
    this.byCell.set(name, byCell)
    return list
  }
}
