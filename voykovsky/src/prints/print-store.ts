import type { Step } from './step'

/** Numbers kept of every step: x, z, yaw, length, side, depth, drag, wet, and new snow, thaw and seconds when it was made */
const size = 11
/** Metres of a cell that keeps one print of each foot and way */
const cell = 0.25
/** Metres of new snow over a print that hide it, at least and for every metre of its depth */
const hiding = { least: 0.012, share: 1.1 }
/** Seconds until a wet print has dried */
const drying = 75
/** Prints weaker than this are left out */
const faintest = 0.03
/** Numbers of one print for the graphics chip in each of its two lists */
const lane = 4

/** What happened to the ground so far: metres of new snow, thaw (1 is a soaked cover) and seconds */
export interface GroundPast { fallen: number; thawed: number; seconds: number }

interface Window { x: number; z: number; reach: number }

/** Remembers steps for as long as the page is open, a fixed number of them: a new step in the same small cell, or one that needs the same place in the list, takes the place of the old one. Makes no garbage */
export class PrintStore {
  private readonly slots: number
  private readonly numbers: Float32Array
  /** Running number of the step in each slot, 0 for none */
  private readonly serials: Float64Array
  private readonly order: Float64Array
  private last = 0

  constructor(slots: number) {
    this.slots = slots
    this.numbers = new Float32Array(slots * size)
    this.serials = new Float64Array(slots)
    this.order = new Float64Array(slots)
  }

  get isEmpty() {
    return this.last === 0
  }

  clear() {
    this.serials.fill(0)
    this.last = 0
  }

  /** Keeps a step and returns its slot */
  add(step: Step, past: GroundPast) {
    const slot = this.findSlot(step)
    const { numbers } = this
    const at = slot * size
    numbers[at] = step.x
    numbers[at + 1] = step.z
    numbers[at + 2] = step.yaw
    numbers[at + 3] = step.length
    numbers[at + 4] = step.side
    numbers[at + 5] = step.depth
    numbers[at + 6] = step.drag
    numbers[at + 7] = step.wet
    numbers[at + 8] = past.fallen
    numbers[at + 9] = past.thawed
    numbers[at + 10] = past.seconds
    this.serials[slot] = ++this.last
    return slot
  }

  /** Writes the newest prints of a square window, the oldest first, and returns their number */
  collect({ window: { x, z, reach }, past, places, looks, most }: { window: Window; past: GroundPast; places: Float32Array; looks: Float32Array; most: number }) {
    const { serials, numbers, order, slots } = this
    let found = 0
    for (let slot = 0; slot < slots; slot++) {
      if (serials[slot] === 0) continue
      if (Math.abs(numbers[slot * size] - x) > reach || Math.abs(numbers[slot * size + 1] - z) > reach) continue
      order[found++] = serials[slot] * slots + slot
    }
    order.subarray(0, found).sort()
    let count = 0
    for (let i = Math.max(found - most, 0); i < found; i++) if (this.write({ slot: order[i] % slots, past, places, looks, at: count })) count++
    return count
  }

  /** Writes one print as it looks by now; false if nothing is left of it */
  write({ slot, past, places, looks, at }: { slot: number; past: GroundPast; places: Float32Array; looks: Float32Array; at: number }) {
    const { numbers } = this
    const from = slot * size
    const depth = numbers[from + 5]
    const fallen = past.fallen - numbers[from + 8]
    const thawed = Math.min(Math.max(past.thawed - numbers[from + 9], 0), 1)
    const left = Math.max(1 - fallen / (hiding.least + depth * hiding.share), 0)
    const dried = Math.max(1 - (past.seconds - numbers[from + 10]) / drying, 0)
    const isMark = depth === 0
    const strength = isMark ? numbers[from + 7] * dried : left
    if (strength < faintest) return false
    places[at * lane] = numbers[from]
    places[at * lane + 1] = numbers[from + 1]
    places[at * lane + 2] = numbers[from + 2]
    // thaw eats the walls away
    places[at * lane + 3] = numbers[from + 3] * (1 + thawed * 0.22)
    looks[at * lane] = strength * numbers[from + 4]
    looks[at * lane + 1] = depth * left
    looks[at * lane + 2] = 0.011 + Math.min(depth * 0.09, 0.014) + Math.min(Math.max(fallen, 0) * 0.5, 0.02) + thawed * 0.02
    looks[at * lane + 3] = numbers[from + 6]
    return true
  }

  private findSlot({ x, z, yaw, side }: Step) {
    const [column, row] = [Math.floor(x / cell), Math.floor(z / cell)]
    const way = (Math.sin(yaw) > 0 ? 2 : 0) + (side > 0 ? 1 : 0)
    const mixed = Math.imul(Math.imul(column, 73856093) ^ Math.imul(row, 19349663) ^ Math.imul(way + 1, 83492791), 0x9e3779b1)
    return (mixed >>> 8) % this.slots
  }
}
