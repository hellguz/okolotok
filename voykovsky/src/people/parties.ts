import type { PartyKind } from './party-kinds'

/** Most members of a party */
export const mostMembers = 3
/** Places that a leader came by, for those who follow in file: how many, and metres between them */
export const trailLength = 16
export const trailStep = 0.45

/** What a party is doing. planning: waits for its way to be found; leaving: comes out of a door; going; staying: at a bench or playground; entering: goes in by a door; standing: keeps to a spot of place.json */
export const partyStates = { free: 0, planning: 1, leaving: 2, going: 3, staying: 4, entering: 5, standing: 6 }

/** Those who walk together, as lists of numbers */
export class Parties {
  readonly capacity: number
  readonly state: Uint8Array
  readonly kinds: PartyKind[]
  readonly count: Uint8Array
  /** Slots of the people, mostMembers for each party */
  readonly members: Int16Array
  /** Numbers of ends in the network */
  readonly origin: Uint16Array
  readonly goal: Uint16Array
  /** Route table of the goal, -1 while it is being made */
  readonly table: Int16Array
  readonly avoidsStairs: Uint8Array
  /** The spot where the party stands, or -1 */
  readonly spot: Int16Array
  /** Where members stand and which way they look, in the order of members */
  readonly placeX: Float32Array
  readonly placeZ: Float32Array
  readonly placeHeading: Float32Array
  /** Edge under the leader, whether it is walked from its start, and metres from where the party got on it */
  readonly edge: Uint16Array
  readonly isForward: Uint8Array
  readonly at: Float32Array
  /** Metres that they keep to the right of the middle of a way */
  readonly side: Float32Array
  /** Metres per second of the slowest member on dry ground */
  readonly pace: Float32Array
  /** The crossing that they may walk on, the one before it, and the one that they wait at, or -1 */
  readonly mayCross: Int16Array
  readonly hadCross: Int16Array
  readonly heldAt: Int16Array
  /** Seconds: waiting at a kerb, left at a bench or until the next pause (timer), left of a pause, without getting on (stuck) */
  readonly held: Float32Array
  readonly timer: Float32Array
  readonly pause: Float32Array
  readonly stuck: Float32Array
  /** 1 while the leader goes back for somebody who is stuck */
  readonly fetches: Uint8Array
  /** Metres from its start at which a party is put on its way in the middle, 0 for one that starts at a door or edge; before the way is known a share of it */
  readonly begin: Float32Array
  /** Way ahead of the leader */
  readonly dirX: Float32Array
  readonly dirZ: Float32Array
  readonly trailX: Float32Array
  readonly trailZ: Float32Array
  /** Place of the newest point in the trail, and how many there are */
  readonly trailHead: Uint8Array
  readonly trailCount: Uint8Array

  constructor(capacity: number) {
    this.capacity = capacity
    this.state = new Uint8Array(capacity)
    this.kinds = new Array<PartyKind>(capacity).fill('adult')
    this.count = new Uint8Array(capacity)
    this.members = new Int16Array(capacity * mostMembers).fill(-1)
    this.origin = new Uint16Array(capacity)
    this.goal = new Uint16Array(capacity)
    this.table = new Int16Array(capacity).fill(-1)
    this.avoidsStairs = new Uint8Array(capacity)
    this.spot = new Int16Array(capacity).fill(-1)
    this.placeX = new Float32Array(capacity * mostMembers)
    this.placeZ = new Float32Array(capacity * mostMembers)
    this.placeHeading = new Float32Array(capacity * mostMembers)
    this.edge = new Uint16Array(capacity)
    this.isForward = new Uint8Array(capacity)
    this.at = new Float32Array(capacity)
    this.side = new Float32Array(capacity)
    this.pace = new Float32Array(capacity)
    this.mayCross = new Int16Array(capacity).fill(-1)
    this.hadCross = new Int16Array(capacity).fill(-1)
    this.heldAt = new Int16Array(capacity).fill(-1)
    this.held = new Float32Array(capacity)
    this.timer = new Float32Array(capacity)
    this.pause = new Float32Array(capacity)
    this.stuck = new Float32Array(capacity)
    this.fetches = new Uint8Array(capacity)
    this.begin = new Float32Array(capacity)
    this.dirX = new Float32Array(capacity)
    this.dirZ = new Float32Array(capacity)
    this.trailX = new Float32Array(capacity * trailLength)
    this.trailZ = new Float32Array(capacity * trailLength)
    this.trailHead = new Uint8Array(capacity)
    this.trailCount = new Uint8Array(capacity)
  }

  member(party: number, place: number) {
    return this.members[party * mostMembers + place]
  }

  /** Forgets everything about the way, for a new one */
  resetWay(party: number) {
    this.at[party] = 0
    this.mayCross[party] = -1
    this.hadCross[party] = -1
    this.heldAt[party] = -1
    this.held[party] = 0
    this.pause[party] = 0
    this.stuck[party] = 0
    this.fetches[party] = 0
  }

  /** Remembers where the leader is, once per trailStep; true if that is a place they have not just been at */
  leaveTrail(party: number, x: number, z: number) {
    const first = party * trailLength
    const newest = first + this.trailHead[party]
    if (this.trailCount[party] > 0 && Math.hypot(x - this.trailX[newest], z - this.trailZ[newest]) < trailStep) return false
    const isBack = this.wasNear(party, x, z)
    this.trailHead[party] = (this.trailHead[party] + 1) % trailLength
    this.trailX[first + this.trailHead[party]] = x
    this.trailZ[first + this.trailHead[party]] = z
    if (this.trailCount[party] < trailLength) this.trailCount[party]++
    return !isBack
  }

  /** Whether the leader was here a few steps ago: who shuttles between two places does not get on */
  private wasNear(party: number, x: number, z: number) {
    for (let back = 1; back < Math.min(this.trailCount[party], 5); back++) {
      const at = this.trailAt(party, back)
      if (Math.hypot(x - this.trailX[at], z - this.trailZ[at]) < trailStep) return true
    }
    return false
  }

  /** Number of the place in trailX and trailZ that the leader left some steps ago */
  trailAt(party: number, back: number) {
    return party * trailLength + ((this.trailHead[party] - back + trailLength * 2) % trailLength)
  }
}
