import type { Lane } from '../people/street-traffic'
import type { PeopleState } from '../people/people-state'

/** Metres per cell, and the ground that the cells cover */
const cell = 8
const columns = 128
const rows = 128
const west = -columns * cell / 2
const north = -rows * cell / 2
const none = -1
/** Metres that a body keeps beside the lane, and that a walker can come nearer in a second */
const kept = 0.35
const drift = 2.5

/** Finds people in the lanes of cars like people.findRoomAhead(), but looks only at those close by, because every car asks ten times a second */
export class PeopleNearLanes {
  private readonly state: PeopleState
  private readonly first = new Int16Array(columns * rows).fill(none)
  private readonly next: Int16Array
  private readonly used: Int32Array
  private usedCount = 0

  constructor(state: PeopleState) {
    this.state = state
    this.next = new Int16Array(state.capacity).fill(none)
    this.used = new Int32Array(state.capacity)
  }

  /** Call once per picture before the cars move */
  update() {
    const { state, first, next, used } = this
    for (let i = 0; i < this.usedCount; i++) first[used[i]] = none
    this.usedCount = 0
    for (let person = 0; person < state.capacity; person++) {
      if (state.active[person] === 0 || state.doorway[person] > 0.5 || state.level[person] === 1) continue
      const at = findRow(state.z[person]) * columns + findColumn(state.x[person])
      if (first[at] === none) used[this.usedCount++] = at
      next[person] = first[at]
      first[at] = person
    }
  }

  /** Metres to the nearest person in a lane or about to step into it */
  findRoomAhead({ x, z, heading, halfWidth, reach }: Lane) {
    const { state } = this
    const wayX = Math.sin(heading)
    const wayZ = -Math.cos(heading)
    const [farX, farZ] = [x + wayX * reach, z + wayZ * reach]
    const margin = halfWidth + kept + drift
    const [left, right] = [findColumn(Math.min(x, farX) - margin), findColumn(Math.max(x, farX) + margin)]
    const [top, bottom] = [findRow(Math.min(z, farZ) - margin), findRow(Math.max(z, farZ) + margin)]
    let nearest = Infinity
    for (let row = top; row <= bottom; row++) {
      for (let column = left; column <= right; column++) {
        for (let person = this.first[row * columns + column]; person !== none; person = this.next[person]) {
          const dx = state.x[person] - x
          const dz = state.z[person] - z
          const along = dx * wayX + dz * wayZ
          if (along < 0 || along > reach || along >= nearest) continue
          const beside = dz * wayX - dx * wayZ
          const later = beside + state.vz[person] * wayX - state.vx[person] * wayZ
          if (Math.abs(beside) < halfWidth + kept || Math.abs(later) < halfWidth + kept || beside * later < 0) nearest = along
        }
      }
    }
    return nearest
  }
}

function findColumn(x: number) {
  return Math.min(Math.max(Math.floor((x - west) / cell), 0), columns - 1)
}

function findRow(z: number) {
  return Math.min(Math.max(Math.floor((z - north) / cell), 0), rows - 1)
}
