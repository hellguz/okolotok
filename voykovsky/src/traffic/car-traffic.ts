import { carBodies } from './car-bodies'
import { countTraffic } from './count-traffic'
import { CrossingLights } from './crossing-lights'
import type { DrivingWeather } from './driving-weather'
import type { StreetUsers } from './street-users'
import type { TrafficFloor } from './traffic-floor'
import type { CellLists, TrafficNet } from './traffic-net'
import type { TrafficRoute } from './traffic-route'
import type { TramPlace } from '../trams/moves/tram-traffic'

/** Most cars at once */
const capacity = 256
/** Seconds between two decisions of a driver */
const thinking = 0.1
/** Numbers of 32 bits that hold one bit per car */
const words = capacity / 32
/** Metres kept to a car in front and to the place where one has to wait */
const gaps = { car: 1.9, line: 0.9, person: 1.8, exit: 1.5 }
/** Metres per second cubed: how fast drivers change their mind gently and in need */
const jerk = { gentle: 3.2, brake: 7, need: 30 }
const announced = 7
/** Radians per metre from which on a way counts as a tight bend */
const bent = 0.06
const none = -1
/** Half the width of the widest car with a little room, metres */
const widest = Math.max(...carBodies.map(({ halfWidth }) => halfWidth)) + 0.1
/** Seconds that somebody lets others go first before the gap may be smaller */
const patience = 14
const tramsAhead = 14
/** Most cars to which one car leaves the way at a place where lanes join */
const letInMost = 6
/** Metres around the visitor and seconds before the next tram within which no car is put on its way, and seconds before a tram that has jumped within which cars give way to it */
const kept = { visitor: 8, tram: 6, jump: 4 }
/** Seconds for which cars let a visitor go first who stands at a crossing without going */
const visitorPatience = 12
/** Seconds of standing after which a car that nobody sees is given up */
const lostAfter = 100
/** Metres after the first touch of two lanes until all cars are in one row */
const joiningLength = 14
/** Seconds after which others let a waiting car go first: on ways as important as its own, and on greater ones */
const asking = { equal: 10, lesser: 18, round: 45 }

/** Whether somebody could see a place */
export type Watch = (x: number, y: number, z: number) => boolean

interface Options {
  net: TrafficNet
  floor: TrafficFloor
  crossings: readonly { hasSignals: boolean; a: number[]; b: number[] }[]
  users: StreetUsers
  seed?: number
}

/** All driving cars: each keeps to its route, follows the car in front, and enters a place that it shares with others only once the whole of it is free and there is room behind it */
export class CarTraffic {
  readonly capacity = capacity
  readonly lights: CrossingLights
  readonly weather: DrivingWeather = { pace: 1, braking: 1.9, grip: 7, thrust: 1.7, sideways: 2.1, headway: 1.25, slide: 0 }
  /** Set these from outside: hour of the day, day off, and a share of the usual number of cars */
  hour = 12
  isWeekend = false
  density = 1
  count = 0
  /** Number of the route of each car, -1 while the place is free */
  readonly route = new Int16Array(capacity).fill(none)
  /** Goes up when a place is taken by another car */
  readonly generation = new Uint16Array(capacity)
  readonly body = new Uint8Array(capacity)
  /** 0 to 1, for paint and other looks that stay */
  readonly chance = new Float32Array(capacity)
  /** Metres along the route of the middle of the car */
  readonly metres = new Float64Array(capacity)
  readonly speed = new Float32Array(capacity)
  readonly thrust = new Float32Array(capacity)
  readonly x = new Float32Array(capacity)
  readonly z = new Float32Array(capacity)
  /** Radians from east to south */
  readonly heading = new Float32Array(capacity)
  /** Bend of the way, radians per metre */
  readonly bend = new Float32Array(capacity)
  readonly signal = new Int8Array(capacity)
  /** Seconds without moving */
  readonly still = new Float32Array(capacity)
  /** Cell of the route in which the middle is, and the place in it from 0 to 1 */
  readonly cell = new Int16Array(capacity)
  readonly within = new Float32Array(capacity)
  /** Set by who draws the cars: 1 while a car is in the picture. A car that is not, far from the visitor and stuck for long, goes away */
  readonly seen = new Uint8Array(capacity)
  private readonly net: TrafficNet
  private readonly floor: TrafficFloor
  private readonly users: StreetUsers
  private readonly crossings: Options['crossings']
  private readonly wanted = new Float32Array(capacity)
  private readonly pace = new Float32Array(capacity)
  private readonly rest = new Float32Array(capacity)
  /** Cells of the route from the tail to the end of what is claimed */
  private readonly tail = new Int16Array(capacity)
  private readonly claimed = new Int16Array(capacity)
  /** Metres that the car can surely still go */
  private readonly sure = new Float32Array(capacity)
  private readonly waits = new Float32Array(capacity)
  private readonly nextTail = new Int16Array(capacity).fill(none)
  private readonly claims: Uint8Array
  /** One bit per car and cell: who has claimed it */
  private readonly claimers: Uint32Array
  /** Whom each car follows */
  private readonly follows = new Int16Array(capacity).fill(none)
  private readonly tails: Int16Array
  /** Who comes to a cell first, when, how important its way is, and when that was said */
  private readonly arrives: Float64Array
  private readonly arrivesRank: Float32Array
  private readonly arrivesBy: Int16Array
  private readonly said: Float64Array
  /** When somebody asked for a cell and how long that car had waited */
  private readonly asked: Float64Array
  private readonly askedFor: Float32Array
  private readonly tramAt: Float64Array
  /** What the look ahead that is under way has found so far, and the seconds ahead that it looks at next */
  private readonly tramNext: Float64Array
  private tramAhead = tramsAhead
  private readonly soonest: Float64Array
  private readonly soonestSaid: Float64Array
  private readonly trams: TramPlace[] = []
  /** Whom a car lets in where lanes join, their generation, how far their way is ahead of the own one, and up to where this counts */
  private readonly letIn = new Int16Array(capacity * letInMost).fill(none)
  private readonly letInGeneration = new Uint16Array(capacity * letInMost)
  private readonly letInShift = new Float32Array(capacity * letInMost)
  private readonly letInUntil = new Float32Array(capacity * letInMost)
  private readonly merging = Array.from({ length: letInMost }, () => ({ car: none, gap: Infinity, shift: 0, until: 0 }))
  private mergingCount = 0
  private readonly sources: { first: number; routes: number[]; shares: number; next: number; isYard: boolean; ease: number }[]
  /** Yard routes that would meet head-on where nobody can wait */
  private readonly clashes: Uint8Array
  private readonly lane = { x: 0, z: 0, heading: 0, halfWidth: 0, reach: 0 }
  private readonly weatherNow: DrivingWeather
  /** Where the visitor stopped and for how long */
  private readonly standing = { x: 0, z: 0, seconds: 0 }
  private clock = 0
  private random: number
  private leader = none
  private gap = Infinity

  constructor({ net, floor, crossings, users, seed = 5 }: Options) {
    this.net = net
    this.floor = floor
    this.crossings = crossings
    this.users = users
    this.random = seed
    this.lights = new CrossingLights(crossings)
    this.claims = new Uint8Array(net.count)
    this.claimers = new Uint32Array(net.count * words)
    this.tails = new Int16Array(net.count).fill(none)
    this.arrives = new Float64Array(net.count)
    this.arrivesRank = new Float32Array(net.count)
    this.arrivesBy = new Int16Array(net.count).fill(none)
    this.said = new Float64Array(net.count).fill(-10)
    this.asked = new Float64Array(net.count).fill(-10)
    this.askedFor = new Float32Array(net.count)
    this.tramAt = new Float64Array(net.count).fill(Infinity)
    this.tramNext = new Float64Array(net.count).fill(Infinity)
    this.soonest = new Float64Array(crossings.length).fill(Infinity)
    this.soonestSaid = new Float64Array(crossings.length).fill(-10)
    this.sources = listSources(net)
    this.clashes = findClashes(net)
    this.weatherNow = { ...this.weather }
    this.followWeather()
  }

  /** Call after a change of weather; it works out the speeds on all routes again */
  followWeather() {
    Object.assign(this.weatherNow, this.weather)
    for (const route of this.net.routes) route.setWeather(this.weather)
  }

  /** Fills the streets as if cars had always been there, for a picture that is about to be taken; it takes some time */
  settle() {
    this.clear()
    this.sweepTrams()
    this.fill()
    for (let i = 0; i < 120; i++) this.update(0.1)
  }

  /** Changes the cars for those of a new hour or number at once, but only where nobody sees it */
  refill(isWatched: Watch) {
    this.sweepTrams()
    for (let car = 0; car < capacity; car++) {
      if (this.route[car] !== none && !isWatched(this.x[car], this.heightOf(car), this.z[car])) this.remove(car)
    }
    this.fill(isWatched)
  }

  /** After trams have jumped in time: takes away the cars on whose tracks one now stands or is about to come */
  clearWay() {
    this.sweepTrams()
    for (let car = 0; car < capacity; car++) if (this.route[car] !== none && this.isBeforeTram(car)) this.remove(car)
  }

  /** Takes all cars away */
  clear() {
    for (let car = 0; car < capacity; car++) if (this.route[car] !== none) this.remove(car)
  }

  update(seconds: number) {
    const step = Math.min(seconds, 0.1)
    if (step <= 0) return
    this.clock += step
    this.lights.update(step)
    for (let looks = Math.ceil(step * 30); looks > 0; looks--) this.watchTrams()
    this.watchVisitor(step)
    this.addCars(step)
    for (let car = 0; car < capacity; car++) {
      if (this.route[car] === none) continue
      this.rest[car] -= step
      if (this.rest[car] <= 0) {
        this.rest[car] += thinking
        this.think(car)
      }
      if (this.isLost(car)) this.remove(car)
      else this.move(car, step)
    }
  }

  /** Seconds until a car that will not stop is on a crossing, Infinity when all wait */
  secondsToCar(crossing: number) {
    return this.clock - this.soonestSaid[crossing] < thinking * 2.5 ? Math.max(this.soonest[crossing] - this.clock, 0) : Infinity
  }

  /** Whether some car is on a crossing or can no longer stop before it */
  isTaken(crossing: number) {
    const { starts, values } = this.net.crossed
    if (crossing + 1 >= starts.length) return false
    for (let i = starts[crossing]; i < starts[crossing + 1]; i++) if (this.claims[values[i]] > 0) return true
    return false
  }

  isOnBridge(car: number) {
    return this.floor.isRaised[this.net.routes[this.route[car]].cells[this.cell[car]]] === 1
  }

  /** Whether the car takes its foot off or brakes, for the lamps */
  isBraking(car: number) {
    return this.thrust[car] < -0.55 || (this.speed[car] < 0.15 && this.still[car] < 40)
  }

  /** Metres of the road below the car */
  private heightOf(car: number) {
    return this.floor.height[this.net.routes[this.route[car]].cells[this.cell[car]] * 2]
  }

  private isBeforeTram(car: number) {
    const { cells } = this.net.routes[this.route[car]]
    for (let i = this.tail[car]; i < this.claimed[car]; i++) if (this.net.rails[cells[i]] === 1 && this.tramAt[cells[i]] - this.clock < kept.jump) return true
    return false
  }

  // ---------- one driver

  private think(car: number) {
    const route = this.net.routes[this.route[car]]
    const { halfLength } = carBodies[this.body[car]]
    const { braking, thrust, headway, grip } = this.weatherNow
    const speed = this.speed[car]
    const front = this.metres[car] + halfLength
    const near = (speed * speed) / (2 * braking)
    const gate = this.claim({ car, route, front, horizon: front + (speed * speed) / (2 * Math.min(braking * 1.6, grip * 0.6)) + 0.7 * speed + 5, sight: front + near * 1.1 + speed + 7 }) - front
    this.findLeader({ car, route, front, until: front + near + speed * headway * 2 + 25 })
    let wish = this.accelerateFreely({ car, route, speed, thrust, braking })
    let sure = Math.min(gate, 200)
    // the one in front and the one let in both count, as either can be the slower one
    for (let round = 0; round < 2; round++) {
      const last = this.leader
      if (round === 1) this.keepBehindMerging({ car, front })
      if (this.leader === none || (round === 1 && this.leader === last)) continue
      const other = this.speed[this.leader]
      wish = Math.min(wish, follow({ speed, other, gap: this.gap - gaps.car, headway, thrust, braking }), keepSafe({ speed, other, gap: this.gap - 0.7, grip }))
      sure = Math.min(sure, this.gap - gaps.car + (other * other) / (2 * grip))
    }
    this.follows[car] = this.leader
    this.sure[car] = sure
    if (gate < near + speed + 7) wish = Math.min(wish, follow({ speed, other: 0, gap: gate - gaps.line, headway: 0.5, thrust, braking }), keepSafe({ speed, other: 0, gap: gate - 0.25, grip }))
    const room = this.findRoom({ car, route, front, reach: near * 1.3 + speed * 1.2 + 4 })
    if (room < Infinity) wish = Math.min(wish, follow({ speed, other: 0, gap: room - gaps.person, headway: 0.5, thrust, braking }), keepSafe({ speed, other: 0, gap: room - 0.8, grip }))
    const crossing = this.findWalkers({ car, route, front, stop: (speed * speed) / (1.5 * grip) })
    if (crossing < Infinity) wish = Math.min(wish, follow({ speed, other: 0, gap: crossing - gaps.line, headway: 0.3, thrust, braking }), keepSafe({ speed, other: 0, gap: crossing - 0.25, grip }))
    this.wanted[car] = Math.max(wish, -grip)
    this.announce({ car, route, front, speed })
  }

  private accelerateFreely({ car, route, speed, thrust, braking }: { car: number; route: TrafficRoute; speed: number; thrust: number; braking: number }) {
    const cell = this.cell[car]
    const { limit } = route
    // a third of a second ahead, so that the foot is on the brake in time
    const later = Math.min(cell + 1 + Math.floor((speed * 0.35) / 2), limit.length - 1)
    const aim = Math.max(Math.min(limit[cell] + (limit[cell + 1] - limit[cell]) * this.within[car], limit[later]) * this.pace[car], 0.5)
    if (speed > aim) return Math.max((aim - speed) / 0.7, -braking * 1.5)
    const share = (speed * speed) / (aim * aim)
    return thrust * (1 - share * share)
  }

  /** Takes the cells ahead one by one, and shared places only as a whole; the place on the route where the car has to stop, Infinity when the way is clear as far as it looks */
  private claim({ car, route, front, horizon, sight }: { car: number; route: TrafficRoute; front: number; horizon: number; sight: number }) {
    const { cells, at, zoneEnd } = route
    let next = this.claimed[car]
    let stop = Infinity
    while (next < cells.length && at[next] < horizon) {
      const end = zoneEnd[next]
      if (end >= 0 && !this.isFree({ car, route, front, from: next, end })) {
        stop = at[next]
        break
      }
      const last = end < 0 ? next + 1 : end
      for (; next < last; next++) this.take(car, cells[next])
    }
    this.claimed[car] = next
    if (stop === Infinity) {
      this.waits[car] = 0
      return this.lookOut({ car, route, front, from: next, sight })
    }
    if (this.speed[car] < 1.5) this.waits[car] += thinking
    return stop
  }

  /** The next shared place further ahead, if it is not free now, so that drivers slow down gently */
  private lookOut({ car, route, front, from, sight }: { car: number; route: TrafficRoute; front: number; from: number; sight: number }) {
    for (let i = from; i < route.cells.length && route.at[i] < sight; i++) {
      if (route.zoneEnd[i] >= 0) return this.isFree({ car, route, front, from: i, end: route.zoneEnd[i] }) ? Infinity : route.at[i]
    }
    return Infinity
  }

  private take(car: number, cell: number) {
    this.claims[cell]++
    this.claimers[cell * words + (car >> 5)] |= 1 << (car & 31)
  }

  private release(car: number, cell: number) {
    if (this.hasClaimed(car, cell) === 0) throw new Error('A car gives back a place that it never had')
    this.claims[cell]--
    this.claimers[cell * words + (car >> 5)] &= ~(1 << (car & 31))
  }

  private hasClaimed(car: number, cell: number) {
    return (this.claimers[cell * words + (car >> 5)] >>> (car & 31)) & 1
  }

  private isFree({ car, route, front, from, end }: { car: number; route: TrafficRoute; front: number; from: number; end: number }) {
    const { at, cells } = route
    const { halfLength } = carBodies[this.body[car]]
    const speed = this.speed[car]
    const needed = this.secondsThrough({ car, route, front, from, until: at[end] + halfLength * 2 })
    const waited = this.waits[car]
    if (route.isKeptClear[from] === 1 && !this.hasRoomBehind({ car, route, front, from, end, length: halfLength * 2 })) {
      this.ask({ route, from, end, waited })
      return false
    }
    this.mergingCount = 0
    let joined = 0
    for (let i = from; i < end; i++) {
      const cell = cells[i]
      if (route.isJoining[i] === 1) joined = at[i + 1]
      if (this.net.rails[cell] === 1 && this.tramAt[cell] - this.clock < needed + 2) return false
      if (!this.mayCross({ cell, isEntry: route.isEntry[i] === 1, seconds: this.secondsFor({ metres: Math.max(at[i] - front, 0), speed, limit: route.limit[from] }), waited })) return false
    }
    const toJoin = joined > front ? this.secondsFor({ metres: joined - front, speed, limit: route.limit[from] }) : 0
    for (let i = from; i < end; i++) {
      const cell = cells[i]
      const isFree = this.isCellFree({ car, cell, ahead: at[i] - front + halfLength, needed, waited, others: this.net.meets }) && (route.isJoining[i] === 0 || this.canJoin({ car, route, index: i, front, needed: toJoin, waited }))
      if (isFree) continue
      this.ask({ route, from, end, waited })
      return false
    }
    for (let i = 0; i < this.mergingCount; i++) this.letGoFirst({ car, noted: this.merging[i] })
    return true
  }

  /** Where a lane joins, cars go in one after the other like the teeth of a zip */
  private canJoin({ car, route, index, front, needed, waited }: { car: number; route: TrafficRoute; index: number; front: number; needed: number; waited: number }) {
    const { net: { beside, rank } } = this
    const cell = route.cells[index]
    for (let b = beside.starts[cell]; b < beside.starts[cell + 1]; b++) {
      const other = beside.values[b]
      let isClaimed = false
      for (let first = this.findClaimer({ car, cell: other, from: 0 }); first !== none; first = this.findClaimer({ car, cell: other, from: first + 1 })) {
        const shift = this.shiftTo({ route, index, other, car: first })
        // who follows this car is no hindrance, unless it has come up beside it
        if (this.isInRow(car, first) && !(shift + this.metres[first] > this.metres[car] - 3)) continue
        isClaimed = true
        const gap = shift + this.metres[first] - carBodies[this.body[first]].halfLength - front
        if (!(gap > gaps.car)) return false
        this.noteMerging({ car: first, gap, shift, until: route.at[index] + joiningLength })
      }
      if (isClaimed) continue
      if (this.clock - this.asked[other] < thinking * 2.5 && this.askedFor[other] > Math.max(waited, rank[cell] > rank[other] ? asking.lesser : 0)) return false
      if (this.clock - this.said[other] > thinking * 2.5 || this.isInRow(car, this.arrivesBy[other])) continue
      const before = this.arrivesRank[other] - rank[cell]
      if (before < 0) continue
      const until = this.arrives[other] - this.clock
      if (before > 0) {
        if (until < needed + (waited > patience ? 0.4 : 1.4)) return false
        continue
      }
      const first = this.arrivesBy[other]
      if (this.route[first] === none || first === car) continue
      const ahead = this.shiftTo({ route, index, other, car: first }) + this.metres[first] - this.metres[car]
      if (ahead > 0 && ahead < 7) return false
    }
    return true
  }

  /** Remembers a car that is ahead where the lanes join, in the place of the furthest one when there are too many */
  private noteMerging({ car, gap, shift, until }: { car: number; gap: number; shift: number; until: number }) {
    const { merging } = this
    let slot = 0
    while (slot < this.mergingCount && merging[slot].car !== car) slot++
    const isNew = slot === this.mergingCount
    if (isNew && slot < letInMost) {
      this.mergingCount++
      merging[slot].gap = Infinity
    } else if (isNew) {
      slot = 0
      for (let i = 1; i < letInMost; i++) if (merging[i].gap > merging[slot].gap) slot = i
    }
    const noted = merging[slot]
    if (gap >= noted.gap) return
    noted.car = car
    noted.gap = gap
    noted.shift = shift
    noted.until = until
  }

  /** From now on this car stays behind the other, which is still on its own lane */
  private letGoFirst({ car, noted: { car: other, shift, until } }: { car: number; noted: { car: number; shift: number; until: number } }) {
    const { letIn } = this
    const [first, last] = [car * letInMost, car * letInMost + letInMost]
    let slot = first
    while (slot < last && letIn[slot] !== other) slot++
    if (slot === last) for (slot = first; slot < last && letIn[slot] !== none; slot++);
    // all places taken: those are nearer or will be past soon, and the one that is let in now is the last word
    if (slot === last) slot = last - 1
    letIn[slot] = other
    this.letInGeneration[slot] = this.generation[other]
    this.letInShift[slot] = shift
    this.letInUntil[slot] = until
  }

  /** Metres to add to the place of another car on its route to get its place on this one, NaN when it does not come there */
  private shiftTo({ route, index, other, car }: { route: TrafficRoute; index: number; other: number; car: number }) {
    const { ends } = this.net
    const { cells, at } = this.net.routes[this.route[car]]
    const own = route.cells[index] * 6
    for (let i = this.tail[car]; i < cells.length && at[i] < this.metres[car] + 120; i++) {
      if (cells[i] !== other) continue
      return route.at[index] + (ends[other * 6] - ends[own]) * Math.cos(ends[own + 2]) + (ends[other * 6 + 1] - ends[own + 1]) * Math.sin(ends[own + 2]) - at[i]
    }
    return NaN
  }

  /** The car that was let in counts as the one in front before it is on the same lane */
  private keepBehindMerging({ car, front }: { car: number; front: number }) {
    for (let slot = car * letInMost; slot < car * letInMost + letInMost; slot++) {
      const other = this.letIn[slot]
      if (other === none) continue
      if (this.generation[other] !== this.letInGeneration[slot] || this.route[other] === none || front > this.letInUntil[slot]) {
        this.letIn[slot] = none
        continue
      }
      const gap = this.letInShift[slot] + this.metres[other] - carBodies[this.body[other]].halfLength - front
      if (gap >= this.gap) continue
      this.gap = gap
      this.leader = other
    }
  }

  /** Who has waited long for others only makes known that it is their turn */
  private ask({ route: { cells }, from, end, waited }: { route: TrafficRoute; from: number; end: number; waited: number }) {
    // who is held up by something else must not hold up everybody
    if (waited < asking.equal || waited % asking.round > asking.round * 0.8) return
    for (let i = from; i < end; i++) {
      const cell = cells[i]
      if (this.clock - this.asked[cell] < thinking * 1.5 && this.askedFor[cell] > waited) continue
      this.asked[cell] = this.clock
      this.askedFor[cell] = waited
    }
  }

  private isCellFree({ car, cell, ahead, needed, waited, others }: { car: number; cell: number; ahead: number; needed: number; waited: number; others: CellLists }) {
    const { rank, ends } = this.net
    const margin = waited > patience ? 0.4 : 1.4
    for (let m = others.starts[cell]; m < others.starts[cell + 1]; m++) {
      const other = others.values[m]
      if (this.findClaimer({ car, cell: other, from: 0, ahead }) !== none) return false
      if (this.clock - this.asked[other] < thinking * 2.5 && this.askedFor[other] > Math.max(waited, rank[cell] > rank[other] ? asking.lesser : 0)) return false
      if (this.clock - this.said[other] > thinking * 2.5 || this.isBehind({ car, other: this.arrivesBy[other], cell: other, ahead })) continue
      const before = this.arrivesRank[other] - rank[cell]
      if (before < 0) continue
      if (before === 0) {
        // equal ways: the one from the right goes first, until somebody loses patience
        const right = -Math.sin(ends[cell * 6 + 2]) * Math.cos(ends[other * 6 + 2]) + Math.cos(ends[cell * 6 + 2]) * Math.sin(ends[other * 6 + 2])
        if (right > -0.3 || waited > 2 + this.chance[car] * 4) continue
      }
      const until = this.arrives[other] - this.clock
      if (until < (waited > patience * 2 ? needed * 0.6 : needed) + margin) return false
    }
    return true
  }

  /** The next car, from a number on, that has claimed a cell and, unless ahead is left out, does not come there behind this one */
  private findClaimer({ car, cell, from, ahead }: { car: number; cell: number; from: number; ahead?: number }) {
    if (this.claims[cell] <= this.hasClaimed(car, cell)) return none
    for (let word = from >> 5; word < words; word++) {
      let bits = this.claimers[cell * words + word]
      if (word === from >> 5) bits &= -1 << (from & 31)
      while (bits !== 0) {
        const other = word * 32 + 31 - Math.clz32(bits & -bits)
        if (other !== car && (ahead === undefined || !this.isBehind({ car, other, cell, ahead }))) return other
        bits &= bits - 1
      }
    }
    return none
  }

  /** Whether another car is in the row behind this one and also farther from a cell than this one from its own place there: who lets this one in only further on may still cross its way before */
  private isBehind({ car, other, cell, ahead }: { car: number; other: number; cell: number; ahead: number }) {
    if (!this.isInRow(car, other) || this.route[other] === none) return false
    const { cells, at } = this.net.routes[this.route[other]]
    const front = this.metres[other] + carBodies[this.body[other]].halfLength
    for (let i = this.tail[other]; i < cells.length && at[i] - front <= ahead; i++) if (cells[i] === cell) return false
    return true
  }

  private isInRow(car: number, last: number) {
    let other = last
    for (let i = 0; i < 6 && other !== none; i++) {
      other = this.follows[other]
      if (other === car) return true
    }
    return false
  }

  /** Lights and people of the crossings on a cell */
  private mayCross({ cell, isEntry, seconds, waited }: { cell: number; isEntry: boolean; seconds: number; waited: number }) {
    const { crossings } = this.net
    const { walking, waiting } = this.users
    for (let k = crossings.starts[cell]; k < crossings.starts[cell + 1]; k++) {
      const crossing = crossings.values[k]
      if (walking[crossing] > 0) return false
      const { hasSignals } = this.crossings[crossing]
      if (hasSignals && isEntry && this.lights.greenForCars(crossing) <= Math.min(seconds, 20)) return false
      if (hasSignals && this.lights.greenForPeople(crossing) === 0) continue
      if (waiting[crossing] > 0 && waited < 20) return false
      if (this.standing.seconds < visitorPatience && this.isVisitorAt(crossing)) return false
    }
    return true
  }

  /** Metres to a crossing that somebody has just stepped on, or to tracks on which a tram comes, where the car can still stop */
  private findWalkers({ car, route, front, stop }: { car: number; route: TrafficRoute; front: number; stop: number }) {
    const { crossings, rails } = this.net
    for (let i = this.cell[car]; i < this.claimed[car]; i++) {
      if (route.at[i] - front < stop + 0.3) continue
      const cell = route.cells[i]
      if (rails[cell] === 1 && rails[route.cells[i - 1]] === 0 && this.isTramNear({ car, route, front, from: i })) return route.at[i] - front
      for (let k = crossings.starts[cell]; k < crossings.starts[cell + 1]; k++) if (this.users.walking[crossings.values[k]] > 0) return route.at[i] - front
    }
    return Infinity
  }

  /** Whether a tram comes before the car has left the tracks that begin at a cell of its route */
  private isTramNear({ car, route, front, from }: { car: number; route: TrafficRoute; front: number; from: number }) {
    const { cells, at } = route
    let soonest = Infinity
    let end = from
    for (; end < cells.length && this.net.rails[cells[end]] === 1; end++) soonest = Math.min(soonest, this.tramAt[cells[end]])
    if (soonest === Infinity) return false
    return soonest - this.clock < this.secondsThrough({ car, route, front, from, until: at[end] + carBodies[this.body[car]].halfLength * 2 }) + 1
  }

  /** Seconds until the front is at a place of the route; the bends on the way and behind it count as well, where the tail follows slowly */
  private secondsThrough({ car, route: { cells, at, limit }, front, from, until }: { car: number; route: TrafficRoute; front: number; from: number; until: number }) {
    let seconds = 0
    for (let i = this.cell[car]; i < cells.length && at[i] < until; i++) seconds += Math.max(Math.min(at[i + 1], until) - Math.max(at[i], front), 0) / Math.max(limit[i], 1.5)
    return Math.max(this.secondsFor({ metres: until - front, speed: this.speed[car], limit: limit[from] }), seconds)
  }

  private watchVisitor(step: number) {
    const { standing, users: { viewer } } = this
    standing.seconds += step
    if (Math.abs(viewer.x - standing.x) + Math.abs(viewer.z - standing.z) < 0.4) return
    standing.x = viewer.x
    standing.z = viewer.z
    standing.seconds = 0
  }

  private isVisitorAt(crossing: number) {
    const { a, b } = this.crossings[crossing]
    const { viewer } = this.users
    const [east, south] = [b[0] - a[0], b[1] - a[1]]
    const along = Math.min(Math.max(((viewer.x - a[0]) * east + (viewer.z - a[1]) * south) / (east * east + south * south), 0), 1)
    return Math.hypot(a[0] + east * along - viewer.x, a[1] + south * along - viewer.z) < 1.7
  }

  /** Nobody enters a place that they could not leave again: the car in front must be able to go far enough */
  private hasRoomBehind({ car, route, front, from, end, length }: { car: number; route: TrafficRoute; front: number; from: number; end: number; length: number }) {
    const needed = route.at[end] + length + gaps.exit
    this.findLeader({ car, route, front, until: needed })
    if (this.leader === none) return true
    if (front + this.gap + this.sure[this.leader] < needed) return false
    // somebody may step before the car in front, so to get off tracks only the way counts that it still rolls while braking
    const tracks = this.findEndOfRails({ route, from, end })
    const speed = this.speed[this.leader]
    return tracks === none || front + this.gap + (speed * speed) / (2 * this.weatherNow.grip) >= route.at[tracks] + length + gaps.exit
  }

  /** The first cell behind the last tracks between two cells of a route */
  private findEndOfRails({ route: { cells }, from, end }: { route: TrafficRoute; from: number; end: number }) {
    for (let i = end; i > from; i--) if (this.net.rails[cells[i - 1]] === 1) return i
    return none
  }

  private secondsFor({ metres, speed, limit }: { metres: number; speed: number; limit: number }) {
    const { thrust } = this.weatherNow
    const push = thrust * 0.7
    return Math.max((Math.sqrt(speed * speed + 2 * push * metres) - speed) / push, metres / Math.max(limit, 1.5))
  }

  /** Writes the nearest car whose tail lies ahead on the route, or just after a fork beside it, into leader and gap */
  private findLeader({ car, route, front, until }: { car: number; route: TrafficRoute; front: number; until: number }) {
    const { cells, at } = route
    const { beside } = this.net
    this.leader = none
    this.gap = Infinity
    for (let i = this.cell[car]; i < cells.length && at[i] < until; i++) {
      this.findTail({ car, cell: cells[i], start: at[i], front })
      for (let k = beside.starts[cells[i]]; k < beside.starts[cells[i] + 1]; k++) this.findTailBeside({ car, cell: cells[i], other: beside.values[k], start: at[i], front })
      if (this.leader !== none) return
    }
  }

  private findTail({ car, cell, start, front }: { car: number; cell: number; start: number; front: number }) {
    for (let other = this.tails[cell]; other !== none; other = this.nextTail[other]) {
      if (other === car) continue
      const { at } = this.net.routes[this.route[other]]
      const tail = this.metres[other] - carBodies[this.body[other]].halfLength
      const gap = start + tail - at[this.tail[other]] - front
      // the one behind is not in front, even with its tail in the same cell
      if (gap + carBodies[this.body[car]].halfLength < 0 || gap >= this.gap) continue
      this.gap = gap
      this.leader = other
    }
  }

  /** On another lane the place of the tail along this one counts */
  private findTailBeside({ car, cell, other: lane, start, front }: { car: number; cell: number; other: number; start: number; front: number }) {
    const { ends, ways } = this.net
    for (let other = this.tails[lane]; other !== none; other = this.nextTail[other]) {
      if (other === car) continue
      const { halfLength } = carBodies[this.body[other]]
      const [east, south] = [this.x[other] - Math.cos(this.heading[other]) * halfLength - ends[cell * 6], this.z[other] - Math.sin(this.heading[other]) * halfLength - ends[cell * 6 + 1]]
      const gap = start + east * ways[cell * 4] + south * ways[cell * 4 + 1] - front
      if (gap + carBodies[this.body[car]].halfLength < 0 || gap >= this.gap) continue
      this.gap = gap
      this.leader = other
    }
  }

  /** Metres to a person or the visitor in the way */
  private findRoom({ car, route, front, reach }: { car: number; route: TrafficRoute; front: number; reach: number }) {
    const { halfWidth, halfLength } = carBodies[this.body[car]]
    // below a bridge everybody walks, on it nobody does
    if (this.isOnBridge(car)) return Infinity
    const { lane, users: { viewer } } = this
    const { cells, at } = route
    let from = this.cell[car]
    let done = 0
    let room = Infinity
    lane.x = this.x[car] + Math.cos(this.heading[car]) * halfLength
    lane.z = this.z[car] + Math.sin(this.heading[car]) * halfLength
    lane.halfWidth = halfWidth + 0.1
    let heading = this.heading[car]
    // a bend is looked at as three straight strips
    for (let part = 0; part < 3 && done < reach && room === Infinity; part++) {
      const far = this.findBendAhead({ route, from, until: front + reach, heading })
      const straight = Math.min(Math.max(at[far] - front - done, 3.5), reach - done)
      lane.heading = heading + (far < cells.length ? (route.heading[far] - heading) * 0.4 : 0) + Math.PI / 2
      lane.reach = straight
      room = done + this.users.findRoomAhead(lane)
      done += straight
      from = far
      while (from < cells.length && at[from] < front + done) from++
      if (from >= cells.length || this.floor.isRaised[cells[from]] === 1) break
      heading = route.heading[from]
      done = Math.max(at[from] - front, done)
      lane.x = this.net.ends[cells[from] * 6]
      lane.z = this.net.ends[cells[from] * 6 + 1]
    }
    // whoever sets off looks along its sides as well, where somebody may have come close to the standing car
    const bend = this.speed[car] < 3 ? bent / 4 : bent
    if (Math.abs(this.bend[car]) > bend || Math.abs(route.bend[Math.min(this.cell[car] + 3, cells.length)]) > bend) room = Math.min(room, this.findRoomBeside({ car, route, reach: Math.min(reach, 7) }))
    if (Math.abs(viewer.x - this.x[car]) + Math.abs(viewer.z - this.z[car]) > reach * 1.5 + 12) return room
    return Math.min(room, this.findVisitor({ car, route, front, reach }))
  }

  /** In a tight bend the sides of the body come close to who stands beside the way: metres until they would touch */
  private findRoomBeside({ car, route: { cells, at, heading }, reach }: { car: number; route: TrafficRoute; reach: number }) {
    const { ends } = this.net
    const { lane } = this
    const { halfWidth, halfLength } = carBodies[this.body[car]]
    lane.halfWidth = halfWidth - 0.12 - Math.min(this.still[car] / 60, 0.1)
    lane.reach = halfLength * 2
    for (let i = this.cell[car] + 1; i <= cells.length && at[i] - this.metres[car] < reach; i++) {
      const key = cells[i - 1] * 6 + 3
      lane.heading = heading[i] + Math.PI / 2
      lane.x = ends[key] - Math.cos(heading[i]) * halfLength
      lane.z = ends[key + 1] - Math.sin(heading[i]) * halfLength
      if (this.users.findRoomAhead(lane) < Infinity) return Math.max(at[i] - this.metres[car] - 0.4, 0)
    }
    return Infinity
  }

  /** First cell of a route after a cell that no longer lies straight ahead, or on a bridge, under which others may walk */
  private findBendAhead({ route: { cells, at, heading: headings }, from, until, heading }: { route: TrafficRoute; from: number; until: number; heading: number }) {
    const { ends } = this.net
    const [x, z] = [ends[cells[from] * 6], ends[cells[from] * 6 + 1]]
    let far = from + 1
    while (far < cells.length && at[far] < until && this.floor.isRaised[cells[far]] === 0 && Math.abs(headings[far] - heading) < 0.14 && Math.abs((ends[cells[far] * 6 + 4] - z) * Math.cos(heading) - (ends[cells[far] * 6 + 3] - x) * Math.sin(heading)) < 0.5) far++
    return far
  }

  private findVisitor({ car, route, front, reach }: { car: number; route: TrafficRoute; front: number; reach: number }) {
    const { viewer } = this.users
    const { ends } = this.net
    const width = carBodies[this.body[car]].halfWidth + 0.75
    for (let i = this.cell[car]; i < route.cells.length && route.at[i] < front + reach; i++) {
      const cell = route.cells[i] * 6
      const [east, south] = [ends[cell + 3] - ends[cell], ends[cell + 4] - ends[cell + 1]]
      const length = Math.hypot(east, south)
      const along = ((viewer.x - ends[cell]) * east + (viewer.z - ends[cell + 1]) * south) / length
      const beside = Math.abs((viewer.x - ends[cell]) * south - (viewer.z - ends[cell + 1]) * east) / length
      if (along >= -0.2 && along <= length + 0.2 && beside < width && route.at[i] + along > front - 0.5) return route.at[i] + along - front - 0.4
    }
    return Infinity
  }

  /** Tells the others when this car comes to the places ahead, and people at crossings which cars will not stop */
  private announce({ car, route, front, speed }: { car: number; route: TrafficRoute; front: number; speed: number }) {
    const { at, cells } = route
    const { crossings, rank } = this.net
    const pace = Math.max(speed, 1.5)
    const claimed = this.claimed[car]
    for (let i = this.tail[car]; i < claimed; i++) {
      for (let k = crossings.starts[cells[i]]; k < crossings.starts[cells[i] + 1]; k++) this.tell(crossings.values[k], this.clock + Math.max(at[i] - front, 0) / pace)
    }
    // who stands at a gate for others is not coming
    if (speed < 1 && (this.waits[car] > 1.5 || this.still[car] > 1.5)) return
    const until = front + Math.max(speed * announced, 6)
    for (let i = claimed; i < cells.length && at[i] < until; i++) {
      const cell = cells[i]
      const time = this.clock + Math.max(at[i] - front, 0) / pace
      if (this.clock - this.said[cell] < thinking * 1.2 && this.arrives[cell] < time) continue
      this.said[cell] = this.clock
      this.arrives[cell] = time
      this.arrivesRank[cell] = rank[cell]
      this.arrivesBy[cell] = car
    }
  }

  private tell(crossing: number, time: number) {
    if (this.clock - this.soonestSaid[crossing] < thinking * 1.2 && this.soonest[crossing] < time) return
    this.soonestSaid[crossing] = this.clock
    this.soonest[crossing] = time
  }

  // ---------- moving

  private move(car: number, step: number) {
    const route = this.net.routes[this.route[car]]
    const change = this.wanted[car] - this.thrust[car]
    const quick = this.wanted[car] < -3 ? jerk.need : change < 0 ? jerk.brake : jerk.gentle
    this.thrust[car] += Math.min(Math.max(change, -quick * step), quick * step)
    const before = this.speed[car]
    this.speed[car] = Math.max(before + this.thrust[car] * step, 0)
    if (this.speed[car] === 0 && this.thrust[car] < 0) this.thrust[car] = 0
    this.still[car] = this.speed[car] < 0.1 ? this.still[car] + step : 0
    this.metres[car] += ((before + this.speed[car]) / 2) * step
    const { halfLength } = carBodies[this.body[car]]
    if (this.metres[car] + halfLength >= route.length - 0.3) {
      this.remove(car)
      return
    }
    while (route.at[this.cell[car] + 1] < this.metres[car]) this.cell[car]++
    if (route.at[this.tail[car] + 1] < this.metres[car] - halfLength - 0.2) this.pullTail(car, route)
    this.pose(car, route)
  }

  /** Whether nobody would notice that a car is gone which has been stuck for long, so that no jam lasts */
  private isLost(car: number) {
    const { viewer } = this.users
    return this.still[car] > lostAfter && this.seen[car] === 0 && Math.hypot(viewer.x - this.x[car], viewer.z - this.z[car]) > 60
  }

  private pullTail(car: number, route: TrafficRoute) {
    const back = this.metres[car] - carBodies[this.body[car]].halfLength - 0.2
    this.unlink(car, route.cells[this.tail[car]])
    while (route.at[this.tail[car] + 1] < back) this.release(car, route.cells[this.tail[car]++])
    this.link(car, route.cells[this.tail[car]])
  }

  /** On a smooth curve through the nodes */
  private pose(car: number, route: TrafficRoute) {
    const cell = this.cell[car]
    const { ends, length, ways } = this.net
    const key = route.cells[cell]
    const metres = length[key]
    const t = Math.min(Math.max((this.metres[car] - route.at[cell]) / metres, 0), 1)
    const [a, b] = [key * 6, key * 6 + 3]
    const t2 = t * t
    const t3 = t2 * t
    const pull = (t3 - 2 * t2 + t) * metres
    const push = (t3 - t2) * metres
    const late = 3 * t2 - 2 * t3
    this.x[car] = ends[a] * (1 - late) + ends[b] * late + pull * ways[key * 4] + push * ways[key * 4 + 2]
    this.z[car] = ends[a + 1] * (1 - late) + ends[b + 1] * late + pull * ways[key * 4 + 1] + push * ways[key * 4 + 3]
    this.within[car] = t
    this.bend[car] = route.bend[cell] + (route.bend[cell + 1] - route.bend[cell]) * t
    this.heading[car] = route.heading[cell] + (route.heading[cell + 1] - route.heading[cell]) * t + this.slip(car)
    this.signal[car] = route.signal[cell]
  }

  /** On ice the tail wanders a little when somebody brakes or turns, two degrees at most */
  private slip(car: number) {
    const { slide, grip } = this.weatherNow
    if (slide === 0) return 0
    const speed = this.speed[car]
    const strain = Math.min(Math.hypot(this.thrust[car], this.bend[car] * speed * speed) / grip, 1)
    return slide * 0.036 * strain * Math.min(speed / 4, 1) * Math.sin(this.metres[car] * 0.21 + this.chance[car] * 40)
  }

  // ---------- coming and going

  private fill(isWatched?: Watch) {
    for (const source of this.sources) {
      const every = this.secondsBetween(source)
      for (let seconds = every * this.chanceNow(); seconds < 150; seconds += every * (0.4 + 1.2 * this.chanceNow())) {
        const route = this.pickRoute(source)
        const { limit, length } = this.net.routes[route]
        const metres = seconds * limit[0] * 0.8
        if (metres < length - 12) this.place({ route, metres: metres + 3, isWatched })
      }
    }
  }

  private addCars(step: number) {
    for (const source of this.sources) {
      source.next -= step
      if (source.next > 0) continue
      const route = this.pickRoute(source)
      if (!this.place({ route, metres: 2.8 })) {
        source.next = source.isYard ? 20 : 1
        continue
      }
      source.next = -Math.log(1 - this.chanceNow() * 0.98) * this.secondsBetween(source)
    }
  }

  private secondsBetween({ routes, isYard, ease }: { routes: number[]; isYard: boolean; ease: number }) {
    const { kind } = this.net.routes[routes[0]]
    const flow = ease * this.weatherNow.pace * countTraffic({ kind, hour: this.hour, isWeekend: this.isWeekend }) * (isYard ? 1 : Math.sqrt(this.net.rank[this.net.routes[routes[0]].cells[0]] / 3))
    return 3600 / Math.max(flow * this.density, 0.01)
  }

  private pickRoute({ routes, shares }: { routes: number[]; shares: number }) {
    let left = this.chanceNow() * shares
    for (const route of routes) {
      left -= this.net.routes[route].share * this.net.routes[route].ease
      if (left <= 0) return route
    }
    return routes[routes.length - 1]
  }

  /** Puts a new car on a route if there is room; false otherwise */
  private place({ route: number, metres, isWatched }: { route: number; metres: number; isWatched?: Watch }) {
    const car = this.route.indexOf(none)
    if (car < 0 || this.density <= 0) return false
    const route = this.net.routes[number]
    const body = this.pickBody(route)
    if (body === none || (route.kind === 'yard' && this.hasClash(number))) return false
    const { halfLength } = carBodies[body]
    const { at, cells, zoneEnd } = route
    let cell = 0
    while (at[cell + 1] < metres) cell++
    let tail = cell
    while (tail > 0 && at[tail] > metres - halfLength - 0.2) tail--
    let end = cell
    while (end < cells.length && at[end] < metres + halfLength + 0.5) end++
    for (let i = tail; i < end; i++) if (zoneEnd[i] >= 0) return false
    // nobody starts close to another car, neither in front nor behind
    if (this.isCrowded({ route, from: Math.max(tail - 8, 0), to: Math.min(end + 7, cells.length) })) return false
    if (!this.isOpen({ route, from: tail, to: end })) return false
    if (isWatched) {
      const { ends } = this.net
      if (isWatched(ends[cells[cell] * 6], this.floor.height[cells[cell] * 2], ends[cells[cell] * 6 + 1])) return false
    }
    this.route[car] = number
    this.generation[car]++
    this.body[car] = body
    this.chance[car] = this.chanceNow()
    this.metres[car] = metres
    this.cell[car] = cell
    this.tail[car] = tail
    this.claimed[car] = end
    this.pace[car] = 0.9 + this.chanceNow() * 0.2
    this.thrust[car] = 0
    this.wanted[car] = 0
    this.waits[car] = 0
    this.still[car] = 0
    this.follows[car] = none
    this.letIn.fill(none, car * letInMost, car * letInMost + letInMost)
    this.sure[car] = 0
    this.rest[car] = this.chanceNow() * thinking
    for (let i = tail; i < end; i++) this.take(car, cells[i])
    this.link(car, cells[tail])
    this.findLeader({ car, route, front: metres + halfLength, until: metres + 60 })
    const safe = this.leader === none ? Infinity : Math.sqrt(Math.max(this.gap - 3, 0) * 2 * this.weatherNow.braking + this.speed[this.leader] ** 2)
    // slow enough to stop before the next shared place, which may not be free
    let shared = end
    while (shared < cells.length && zoneEnd[shared] < 0 && at[shared] < metres + 90) shared++
    const room = Math.max(at[shared] - metres - halfLength - gaps.line - 0.5, 0)
    this.speed[car] = Math.min(route.limit[cell] * this.pace[car], safe, Math.sqrt(room * this.weatherNow.braking * 1.4))
    if (this.gap < this.speed[car] * this.weatherNow.headway + 8) this.speed[car] = Math.min(this.speed[car], this.speed[this.leader])
    this.count++
    this.pose(car, route)
    return true
  }

  private isCrowded({ route, from, to }: { route: TrafficRoute; from: number; to: number }) {
    for (let i = from; i < to; i++) if (this.tails[route.cells[i]] !== none || this.claims[route.cells[i]] > 0) return true
    return false
  }

  /** Whether no person, visitor or tram is or will soon be where a car is to be put */
  private isOpen({ route: { cells }, from, to }: { route: TrafficRoute; from: number; to: number }) {
    const { lane, floor: { isRaised }, net: { ends, length, rails }, users } = this
    lane.halfWidth = widest
    for (let i = from; i < Math.min(to + 3, cells.length); i++) {
      const cell = cells[i]
      if (rails[cell] === 1 && this.tramAt[cell] - this.clock < kept.tram) return false
      if (isRaised[cell] === 1) continue
      lane.x = ends[cell * 6]
      lane.z = ends[cell * 6 + 1]
      if (Math.hypot(users.viewer.x - lane.x, users.viewer.z - lane.z) < kept.visitor) return false
      lane.heading = ends[cell * 6 + 2] + Math.PI / 2
      lane.reach = length[cell]
      if (users.findRoomAhead(lane) < Infinity) return false
    }
    return true
  }

  private pickBody({ widths }: TrafficRoute) {
    let shares = 0
    for (const body of carBodies) if (fits(body, widths)) shares += body.share
    let left = this.chanceNow() * shares
    for (let i = 0; i < carBodies.length; i++) {
      if (!fits(carBodies[i], widths)) continue
      left -= carBodies[i].share
      if (left <= 0) return i
    }
    return none
  }

  private hasClash(number: number) {
    for (let car = 0; car < capacity; car++) if (this.route[car] !== none && this.clashes[number * this.net.routes.length + this.route[car]] === 1) return true
    return false
  }

  private remove(car: number) {
    const { cells } = this.net.routes[this.route[car]]
    for (let i = this.tail[car]; i < this.claimed[car]; i++) this.release(car, cells[i])
    this.unlink(car, cells[this.tail[car]])
    this.route[car] = none
    this.speed[car] = 0
    this.count--
  }

  private link(car: number, cell: number) {
    this.nextTail[car] = this.tails[cell]
    this.tails[cell] = car
  }

  private unlink(car: number, cell: number) {
    let other = this.tails[cell]
    if (other === car) {
      this.tails[cell] = this.nextTail[car]
      return
    }
    while (this.nextTail[other] !== car) {
      other = this.nextTail[other]
      if (other === none) throw new Error('A car is not in the list of its cell')
    }
    this.nextTail[other] = this.nextTail[car]
  }

  /** Looks at the whole time ahead at once */
  private sweepTrams() {
    for (const cell of this.net.railCells) this.tramNext[cell] = Infinity
    this.tramAhead = tramsAhead
    for (let i = 0; i <= tramsAhead; i++) this.watchTrams()
  }

  /** Notes when the next tram comes to each cell on the tracks: one second of the time ahead at each call, from the last to the first */
  private watchTrams() {
    const { railCells, ends } = this.net
    const { tramAhead: ahead, tramAt, tramNext } = this
    const count = this.users.readTrams({ ahead, out: this.trams })
    for (let i = 0; i < count; i++) for (const { x, z, heading, halfLength, halfWidth } of this.trams[i].boxes) {
      const [east, south] = [Math.cos(heading), Math.sin(heading)]
      for (const cell of railCells) {
        const dx = (ends[cell * 6] + ends[cell * 6 + 3]) / 2 - x
        const dz = (ends[cell * 6 + 1] + ends[cell * 6 + 4]) / 2 - z
        if (Math.abs(dx * east + dz * south) < halfLength + 8 && Math.abs(dz * east - dx * south) < halfWidth + 2.6) tramNext[cell] = this.clock + ahead
      }
    }
    this.tramAhead--
    if (this.tramAhead >= 0) return
    this.tramAhead = tramsAhead
    for (const cell of railCells) {
      tramAt[cell] = tramNext[cell]
      tramNext[cell] = Infinity
    }
  }

  private chanceNow() {
    this.random = (this.random + 0x6d2b79f5) | 0
    let t = Math.imul(this.random ^ (this.random >>> 15), 1 | this.random)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Intelligent driver model: keeps a gap that grows with speed and with closing in */
function follow({ speed, other, gap, headway, thrust, braking }: { speed: number; other: number; gap: number; headway: number; thrust: number; braking: number }) {
  if (gap <= 0.05) return speed > other ? -braking * 2 : -0.5
  const wanted = Math.max(speed * headway + (speed * (speed - other)) / (2 * Math.sqrt(thrust * braking)), 0)
  // the first metre does not count, so that queues close up; nobody brakes much harder than is needed
  const needed = Math.max(speed * speed - other * other, 0) / (2 * gap)
  return Math.max(thrust * (1 - ((wanted + 0.35) / gap) ** 2), -Math.max(needed * 1.3, braking * 0.8))
}

/** The brake that is needed at least when the other one stops as hard as it can */
function keepSafe({ speed, other, gap, grip }: { speed: number; other: number; gap: number; grip: number }) {
  const hard = grip * 0.75
  const safe = -hard * 0.25 + Math.sqrt((hard * 0.25) ** 2 + 2 * hard * Math.max(gap, 0) + other * other)
  return speed > safe ? (safe - speed) / 0.15 : Infinity
}

function fits({ halfLength, halfWidth }: { halfLength: number; halfWidth: number }, widths: number[]) {
  return halfWidth <= widths[halfLength > 2.35 ? 1 : 0]
}

/** One source per lane at the edge, and one for each way through a yard */
function listSources({ routes }: TrafficNet) {
  const sources = new Map<string, { first: number; routes: number[]; shares: number; next: number; isYard: boolean; ease: number }>()
  routes.forEach(({ kind, cells, share }, number) => {
    const isYard = kind === 'yard'
    const key = isYard ? `yard ${number}` : `lane ${cells[0]}`
    const source = sources.get(key) ?? { first: cells[0], routes: [], shares: 0, next: isYard ? number * 7 : 0, isYard, ease: 0 }
    source.routes.push(number)
    source.shares += share
    sources.set(key, source)
  })
  // where cars going both ways share one lane, few of them pass
  for (const source of sources.values()) {
    const eased = source.routes.reduce((sum, number) => sum + routes[number].share * routes[number].ease, 0)
    source.ease = eased / source.shares
    source.shares = eased
  }
  return [...sources.values()]
}

/** 1 for pairs of routes that share a long place in opposite directions */
function findClashes({ routes, meets, length, ends, count }: TrafficNet) {
  const clashes = new Uint8Array(routes.length * routes.length)
  const users: number[][] = Array.from({ length: count }, () => [])
  routes.forEach(({ cells }, number) => { for (const cell of cells) users[cell].push(number) })
  routes.forEach(({ kind, cells }, number) => {
    if (kind !== 'yard') return
    const metres = new Float32Array(routes.length)
    for (const cell of cells) {
      const met = new Set<number>()
      for (let m = meets.starts[cell]; m < meets.starts[cell + 1]; m++) {
        const other = meets.values[m]
        if (Math.cos(ends[cell * 6 + 2] - ends[other * 6 + 2]) < -0.7) for (const user of users[other]) met.add(user)
      }
      for (const user of met) metres[user] += length[cell]
    }
    routes.forEach((route, other) => { if (route.kind === 'yard' && metres[other] > 25) clashes[number * routes.length + other] = clashes[other * routes.length + number] = 1 })
  })
  return clashes
}
