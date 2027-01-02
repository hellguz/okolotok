import type { DrivingWeather } from './driving-weather'
import type { RouteKind, TrafficFile } from './traffic-file'
import type { TrafficNet } from './traffic-net'

const halfWheelbase = 1.35
/** Clear metres behind a place that has to be crossed in one go, so that a car can wait there */
const waitingRoom = 7
/** Metres of a lane for both directions in which a car can wait for the street behind it */
const exitRoom = 12
/** Crossings of one junction lie closer than this */
const junctionLength = 48
const signalAhead = 34
/** Metres from the first touch of two lanes in which only one car may be, so that afterwards one follows the other */
const joining = 9

/** A way through the area from edge to edge, as a row of cells */
export class TrafficRoute {
  kind: RouteKind
  share: number
  widths: number[]
  cells: Int32Array
  /** Metres from the start of the route to each node */
  at: Float32Array
  /** Direction of the body at each node, without jumps at half turns */
  heading: Float32Array
  /** Bend of the body's way, radians per metre, at each node */
  bend: Float32Array
  /** Metres per second at each node in the weather of now */
  limit: Float32Array
  /** For cells where cars get into the way of others the cell after that stretch, -1 elsewhere */
  zoneEnd: Int16Array
  /** 1 where another lane in the same direction joins */
  isJoining: Uint8Array
  /** 1 where the shared stretch must never be blocked by somebody who stands in it */
  isKeptClear: Uint8Array
  /** 1 where the first crossing of a junction lies, whose light counts */
  isEntry: Uint8Array
  /** Side to signal to: -1 left, 1 right */
  signal: Int8Array
  length: number
  /** Share of the usual cars that a street lets through where cars from both sides take turns */
  ease: number
  private net: TrafficNet

  constructor({ net, route, cells }: { net: TrafficNet; route: TrafficFile['routes'][number]; cells: number[] }) {
    this.net = net
    this.kind = route.kind
    this.share = route.share
    this.widths = route.widths
    this.cells = Int32Array.from(cells)
    const count = cells.length
    this.at = new Float32Array(count + 1)
    for (let i = 0; i < count; i++) this.at[i + 1] = this.at[i] + net.length[cells[i]]
    this.length = this.at[count]
    this.heading = new Float32Array(count + 1)
    this.bend = new Float32Array(count + 1)
    this.limit = new Float32Array(count + 1)
    this.zoneEnd = new Int16Array(count).fill(-1)
    this.isJoining = new Uint8Array(count)
    this.isKeptClear = new Uint8Array(count)
    this.isEntry = new Uint8Array(count)
    this.signal = new Int8Array(count)
    this.turnBody()
    this.findJoining()
    this.findZones()
    this.findEntries()
    this.findSignals()
    this.ease = this.kind === 'street' && this.findNarrows() > 14 ? 0.3 : 1
  }

  /** Works out the speed at each node: slow enough for the bends, and braking for them in time */
  setWeather({ pace, sideways, braking }: DrivingWeather) {
    const { cells, limit, bend, at, net } = this
    for (let i = 0; i <= cells.length; i++) {
      const speed = net.speed[cells[Math.min(i, cells.length - 1)]]
      const before = net.speed[cells[Math.max(i - 1, 0)]]
      let sharpest = 0
      for (let k = Math.max(i - 1, 0); k <= Math.min(i + 1, cells.length); k++) sharpest = Math.max(sharpest, Math.abs(bend[k]))
      limit[i] = Math.min(Math.min(speed, before) * pace, Math.sqrt(sideways / Math.max(sharpest, 1e-4)))
    }
    for (let i = cells.length - 1; i >= 0; i--) limit[i] = Math.min(limit[i], Math.sqrt(limit[i + 1] ** 2 + 1.4 * braking * (at[i + 1] - at[i])))
  }

  /** The middle of the wheelbase follows the line and the body turns after it */
  private turnBody() {
    const { ends } = this.net
    let heading = ends[this.cells[0] * 6 + 2]
    this.heading[0] = heading
    this.cells.forEach((cell, i) => {
      const from = ends[cell * 6 + 2]
      const turn = shortTurn(from, ends[cell * 6 + 5])
      const steps = 8
      for (let k = 1; k <= steps; k++) heading += (Math.sin(from + (turn * k) / steps - heading) * this.net.length[cell]) / steps / halfWheelbase
      this.heading[i + 1] = heading
    })
    for (let i = 0; i <= this.cells.length; i++) {
      const [a, b] = [Math.max(i - 1, 0), Math.min(i + 1, this.cells.length)]
      this.bend[i] = (this.heading[b] - this.heading[a]) / Math.max(this.at[b] - this.at[a], 0.1)
    }
  }

  private findJoining() {
    const { cells, at, isJoining } = this
    let from = -Infinity
    for (let i = 0; i < cells.length; i++) {
      if (this.isTouched(i)) {
        from = at[i]
        // the other lane reaches a little further back, and whoever waits must not stand there
        for (let k = i - 1; k >= Math.max(i - 3, 0) && this.hasBeside(k); k--) isJoining[k] = 1
      }
      if (at[i] - from < joining && this.hasBeside(i)) isJoining[i] = 1
    }
  }

  private hasBeside(i: number) {
    const { starts } = this.net.beside
    return starts[this.cells[i] + 1] > starts[this.cells[i]]
  }

  /** Whether a lane comes up here that was not beside this one just before */
  private isTouched(i: number) {
    const { cells, net: { beside, ends } } = this
    if (i < 3) return false
    for (let b = beside.starts[cells[i]]; b < beside.starts[cells[i] + 1]; b++) {
      const other = beside.values[b] * 6
      const side = this.sideOf(i, other)
      let isOld = false
      for (let k = i - 3; k < i; k++) for (let c = beside.starts[cells[k]]; c < beside.starts[cells[k] + 1]; c++) {
        const before = beside.values[c] * 6
        isOld ||= Math.hypot(ends[before] - ends[other], ends[before + 1] - ends[other + 1]) < 8 && Math.abs(this.sideOf(k, before) - side) < 0.9
      }
      // arms of a fork begin together
      if (!isOld && Math.abs(side) > 0.5 && !this.isFork(i, other)) return true
    }
    return false
  }

  /** Metres to the right from this way to another cell */
  private sideOf(i: number, other: number) {
    const { ends } = this.net
    const own = this.cells[i] * 6
    return (ends[other + 1] - ends[own + 1]) * Math.cos(ends[own + 2]) - (ends[other] - ends[own]) * Math.sin(ends[own + 2])
  }

  private isFork(i: number, other: number) {
    const { cells, net: { ends } } = this
    for (let k = Math.max(i - 9, 0); k <= i; k++) if (Math.hypot(ends[cells[k] * 6] - ends[other], ends[cells[k] * 6 + 1] - ends[other + 1]) < 1) return true
    return false
  }

  private findZones() {
    const { cells, zoneEnd, at } = this
    let end = -1
    let first = -1
    for (let i = cells.length - 1; i >= 0; i--) {
      if (!this.isShared(cells[i]) && this.isJoining[i] === 0) continue
      // a short clear stretch belongs to the places on both sides of it
      if (end >= 0 && at[first] - at[i + 1] < waitingRoom) zoneEnd.fill(end, i + 1, first)
      else end = i + 1
      zoneEnd[i] = end
      first = i
    }
    this.partExits()
    for (let i = cells.length - 1; i >= 0; i--) this.isKeptClear[i] = zoneEnd[i] >= 0 && (this.isShared(cells[i]) || (i + 1 < zoneEnd[i] && this.isKeptClear[i + 1] === 1)) ? 1 : 0
  }

  /** At the end of a lane for both directions a car may wait for the street: nobody comes towards it there, and whoever turns in waits outside */
  private partExits() {
    const { cells, zoneEnd, at } = this
    for (let first = 0; first < cells.length; first = Math.max(zoneEnd[first], first + 1)) {
      const end = zoneEnd[first]
      if (end < 0) continue
      let exit = end
      while (exit > first && !this.isNarrow(exit - 1)) exit--
      let from = exit
      while (from > first && this.isNarrow(from - 1)) from--
      if (exit === end || at[exit] - at[from] < exitRoom) continue
      zoneEnd.fill(exit, first, exit)
      first = exit
    }
  }

  /** Whether cars come towards this one in the same lane */
  private isNarrow(i: number) {
    const { cells, net: { meets, ends } } = this
    for (let m = meets.starts[cells[i]]; m < meets.starts[cells[i] + 1]; m++) if (Math.cos(ends[cells[i] * 6 + 2] - ends[meets.values[m] * 6 + 2]) < -0.8) return true
    return false
  }

  private isShared(cell: number) {
    const { meets, crossings, rails } = this.net
    return meets.starts[cell + 1] > meets.starts[cell] || crossings.starts[cell + 1] > crossings.starts[cell] || rails[cell] === 1
  }

  /** Metres of the longest place with one lane for both directions */
  private findNarrows() {
    const { cells, at } = this
    let from = 0
    let longest = 0
    for (let i = 0; i < cells.length; i++) {
      if (this.isNarrow(i)) longest = Math.max(longest, at[i + 1] - from)
      else from = at[i + 1]
    }
    return longest
  }

  private findEntries() {
    const { crossings } = this.net
    let last = -1e6
    let crossing = -1
    this.cells.forEach((cell, i) => {
      if (crossings.starts[cell + 1] === crossings.starts[cell]) return
      const here = crossings.values[crossings.starts[cell]]
      const isEntry = this.at[i] - last > junctionLength || here === crossing
      if (!isEntry) return
      this.isEntry[i] = 1
      crossing = here
      if (this.at[i] - last > junctionLength) last = this.at[i]
    })
  }

  private findSignals() {
    this.cells.forEach((cell, i) => {
      const turn = this.net.turn[cell]
      if (Math.abs(turn) < 28) return
      for (let k = i; k >= 0 && this.at[i] - this.at[k] < signalAhead; k--) if (this.signal[k] === 0) this.signal[k] = Math.sign(turn)
    })
  }
}

function shortTurn(from: number, to: number) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from))
}
