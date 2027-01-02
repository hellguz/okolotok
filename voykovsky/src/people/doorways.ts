import type { PeopleState } from './people-state'

/** What the legs of a person follow: free walking, or a short straight way through a door or to a bench. inside is still behind the door */
export const modes = { free: 0, inside: 1, comingOut: 2, goingIn: 3, sittingDown: 4, seated: 5, gettingUp: 6, gone: 7 }

/** Metres per second through a door and onto a bench */
const pace = 0.8

/** Walks people through doors and onto benches, where the field of free room has no way */
export class Doorways {
  readonly mode: Uint8Array
  /** Which end's door or bench it is */
  readonly end: Int16Array
  private state: PeopleState
  /** The short way: from outside to inside, and how much of it is done, 0 outside to 1 inside */
  private outX: Float32Array
  private outZ: Float32Array
  private inX: Float32Array
  private inZ: Float32Array
  private share: Float32Array
  /** How many go in and come out at each door now, so that they go one after the other */
  private goingIn: Uint8Array
  private comingOut: Uint8Array

  constructor(state: PeopleState, ends: number) {
    const { capacity } = state
    this.state = state
    this.mode = new Uint8Array(capacity)
    this.end = new Int16Array(capacity).fill(-1)
    this.outX = new Float32Array(capacity)
    this.outZ = new Float32Array(capacity)
    this.inX = new Float32Array(capacity)
    this.inZ = new Float32Array(capacity)
    this.share = new Float32Array(capacity)
    this.goingIn = new Uint8Array(ends)
    this.comingOut = new Uint8Array(ends)
  }

  isBusy(end: number) {
    return this.goingIn[end] + this.comingOut[end] > 0
  }

  /** For wide doors with a lane for each way; mode is goingIn or comingOut */
  isLaneBusy(end: number, mode: number) {
    return (mode === modes.goingIn ? this.goingIn[end] : this.comingOut[end]) > 0
  }

  outsideX(person: number) {
    return this.outX[person]
  }

  outsideZ(person: number) {
    return this.outZ[person]
  }

  /** Heading of the way out of a door */
  findWayOut(person: number) {
    return Math.atan2(this.outX[person] - this.inX[person], this.inZ[person] - this.outZ[person])
  }

  /** Sets the short way of a person; mode is one of modes */
  start(person: number, mode: number, end: number, outX: number, outZ: number, inX: number, inZ: number) {
    this.outX[person] = outX
    this.outZ[person] = outZ
    this.inX[person] = inX
    this.inZ[person] = inZ
    this.end[person] = end
    this.share[person] = mode === modes.goingIn || mode === modes.sittingDown ? 0 : 1
    this.change(person, mode)
  }

  change(person: number, mode: number) {
    this.count(person, -1)
    this.mode[person] = mode
    this.count(person, 1)
  }

  private count(person: number, by: number) {
    if (this.mode[person] === modes.goingIn) this.goingIn[this.end[person]] += by
    if (this.mode[person] === modes.comingOut) this.comingOut[this.end[person]] += by
  }

  /** Goes on with the short way; when it is done, the mode changes */
  update(person: number, seconds: number) {
    const mode = this.mode[person]
    if (mode === modes.seated || mode === modes.inside || mode === modes.gone) return
    const { x, z, vx, vz, heading, doorway, seat } = this.state
    const dx = this.inX[person] - this.outX[person]
    const dz = this.inZ[person] - this.outZ[person]
    const length = Math.max(Math.hypot(dx, dz), 0.1)
    const inwards = mode === modes.goingIn || mode === modes.sittingDown ? 1 : -1
    const share = Math.min(Math.max(this.share[person] + (inwards * pace * seconds) / length, 0), 1)
    this.share[person] = share
    x[person] = this.outX[person] + dx * share
    z[person] = this.outZ[person] + dz * share
    vx[person] = (dx / length) * pace * inwards
    vz[person] = (dz / length) * pace * inwards
    const isDoor = mode === modes.goingIn || mode === modes.comingOut
    if (isDoor) doorway[person] = share
    else seat[person] = share
    // whoever sits down turns the back to the bench
    const way = isDoor && inwards > 0 ? Math.atan2(dx, -dz) : Math.atan2(-dx, dz)
    heading[person] = turnTowards(heading[person], way, seconds * 5)
    if (share > 0 && share < 1) return
    vx[person] = 0
    vz[person] = 0
    if (mode === modes.goingIn) this.change(person, modes.gone)
    else this.change(person, mode === modes.sittingDown ? modes.seated : modes.free)
  }
}

function turnTowards(from: number, to: number, most: number) {
  const turn = Math.atan2(Math.sin(to - from), Math.cos(to - from))
  return from + Math.min(Math.max(turn, -most), most)
}
