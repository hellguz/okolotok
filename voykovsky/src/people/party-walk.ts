import type { CrossingWatch } from './crossing-watch'
import { type Doorways, modes } from './doorways'
import { findTramStep } from './find-tram-step'
import { mostMembers, type Parties, partyStates, trailLength } from './parties'
import { ages } from './party-kinds'
import { moveToLane } from './move-to-lane'
import type { PartyKeeper } from './party-keeper'
import type { PeopleGrid } from './people-grid'
import { peopleSettings } from './people-settings'
import { covers, loads, type PeopleState } from './people-state'
import type { RouteFollower } from './route-follower'
import type { RouteTables } from './route-tables'
import type { Steering } from './steering'
import type { TramDoor } from './street-traffic'
import type { WalkFloor } from './walk-floor'
import { wayKinds } from './walk-network-file'
import type { WalkNetwork } from './walk-network'
import type { WalkSpace } from './walk-space'
import type { WalkingGround } from './walking-ground'
import type { WalkingWeather } from './walking-weather'

/** Metres to a kerb from which people look whether they may cross */
const kerbReach = 2.6
/** Metres that members may fall behind before the leader slows down, and before the leader waits */
const slowsAt = 1.9
const waitsAt = 3.4
/** Seconds after which the leader goes back for whoever is stuck, and metres at which both go on */
const fetchesAfter = 15
const fetchedAt = 1.2
/** Seconds after the usual time for which somebody still waits for a bus */
const longestWait = 300

export interface WalkParts {
  state: PeopleState
  parties: Parties
  doorways: Doorways
  network: WalkNetwork
  space: WalkSpace
  floor: WalkFloor
  grid: PeopleGrid
  tables: RouteTables
  route: RouteFollower
  steering: Steering
  watch: CrossingWatch
  ground: WalkingGround
  keeper: PartyKeeper
  weather: WalkingWeather
  random: () => number
}

/** What everyone wants next, about five times per second: the leader follows the route, the others keep beside or behind */
export class PartyWalk {
  private parts: WalkParts
  private found = new Int16Array(8)
  private door: TramDoor = { x: 0, z: 0, insideX: 0, insideZ: 0 }

  constructor(parts: WalkParts) {
    this.parts = parts
  }

  /** seconds have passed since this person decided last */
  decide(person: number, seconds: number) {
    const { state, parties, doorways, steering } = this.parts
    const party = state.party[person]
    const place = state.place[person]
    this.pickCover(person)
    if (place === 0 && parties.state[party] === partyStates.staying) this.passStay(party, seconds)
    if (parties.state[party] === partyStates.free) return
    if (parties.state[party] === partyStates.standing) {
      this.keepPlace(person, party, place)
      return
    }
    const mode = doorways.mode[person]
    if (mode === modes.inside) this.comeOut(person, party, place)
    else if (mode === modes.seated && parties.timer[party] <= 0) doorways.change(person, modes.gettingUp)
    if (mode !== modes.free) {
      steering.rest(person)
      if (mode === modes.gone) this.finish(party)
      return
    }
    this.pickLevel(person, party)
    if (parties.state[party] === partyStates.entering) this.enter(person, party, place)
    else if (parties.state[party] === partyStates.staying) this.stay(person, party, place)
    else if (place === 0) this.lead(person, party, seconds)
    else this.accompany(person, party, place)
  }

  // ---------- doors

  /** One after the other, once nobody stands before the door */
  private comeOut(person: number, party: number, place: number) {
    const { parties, doorways, state, network, grid } = this.parts
    if (parties.state[party] !== partyStates.leaving && parties.state[party] !== partyStates.going) return
    const end = parties.origin[party]
    const { kind } = network.ends[end]
    if (kind === 'metro' ? doorways.isLaneBusy(end, modes.comingOut) : kind !== 'tram' && doorways.isBusy(end)) return
    if (place > 0 && !this.isDoorClear(person, parties.member(party, place - 1))) return
    if (this.isCrowded(doorways.outsideX(person), doorways.outsideZ(person), 0.55, person)) return
    state.active[person] = 1
    state.doorway[person] = 1
    state.heading[person] = doorways.findWayOut(person)
    grid.put(person, state.x[person], state.z[person])
    doorways.change(person, modes.comingOut)
    if (place > 0) return
    parties.state[party] = partyStates.going
    parties.dirX[party] = Math.sin(state.heading[person])
    parties.dirZ[party] = -Math.cos(state.heading[person])
  }

  /** Whether the one before has come out far enough for the next one */
  private isDoorClear(person: number, previous: number) {
    const { doorways, state } = this.parts
    if (doorways.mode[previous] === modes.inside) return false
    return doorways.mode[previous] !== modes.comingOut || Math.hypot(state.x[previous] - state.x[person], state.z[previous] - state.z[person]) > 0.6
  }

  private isCrowded(x: number, z: number, reach: number, person: number) {
    const { grid, state } = this.parts
    const count = grid.collect(x, z, 1, this.found)
    for (let i = 0; i < count; i++) {
      const other = this.found[i]
      if (other !== person && Math.hypot(state.x[other] - x, state.z[other] - z) < reach) return true
    }
    return false
  }

  /** The first goes in first, except into a tram */
  private enter(person: number, party: number, place: number) {
    const { parties, doorways, network, state } = this.parts
    const goal = parties.goal[party]
    const { node, inside, kind } = network.ends[goal]
    this.door.x = network.nodeX[node]
    this.door.z = network.nodeZ[node]
    this.door.insideX = inside[0]
    this.door.insideZ = inside[1]
    if (kind === 'metro') moveToLane(this.door, 1)
    const isTram = kind === 'tram'
    if (isTram && !this.findTramDoor(person, goal)) {
      this.waitAtStop(person, party, place)
      return
    }
    const distance = Math.hypot(this.door.x - state.x[person], this.door.z - state.z[person])
    // At a tram whoever stands at the door goes in, or two waiting for their turn there keep the first one out
    const isTurn = isTram && distance < 1.2 || this.isNextAtDoor(person, party, place, distance)
    if (isTurn && distance < 0.55 && (isTram || !(kind === 'metro' ? doorways.isLaneBusy(goal, modes.goingIn) : doorways.isBusy(goal)))) {
      doorways.start(person, modes.goingIn, goal, state.x[person], state.z[person], this.door.insideX, this.door.insideZ)
      return
    }
    if (!isTurn && distance < 1.7) {
      this.parts.steering.rest(person)
      return
    }
    if (place > 0 && !isTram && distance > 0.55 && !this.isDoorAhead(person, party)) this.pickTrail(person, party, isTurn ? 0 : place)
    this.approach(person, party, this.door.x, this.door.z, isTurn ? 0.35 : 0)
  }

  /** The leader goes in first, then whoever stands nearest: one who had to wait for somebody behind would be in the way */
  private isNextAtDoor(person: number, party: number, place: number, distance: number) {
    const { parties, doorways, state } = this.parts
    if (place === 0) return true
    for (let i = 0; i < parties.count[party]; i++) {
      const other = parties.member(party, i)
      if (other === person || doorways.mode[other] === modes.goingIn || doorways.mode[other] === modes.gone) continue
      if (i === 0) return false
      const far = Math.hypot(this.door.x - state.x[other], this.door.z - state.z[other])
      if (far < distance || far === distance && i < place) return false
    }
    return true
  }

  /** Whether nothing stands between a person and this.door; otherwise the steps of the leader lead round it */
  private isDoorAhead(person: number, party: number) {
    const { state, parties, space } = this.parts
    return space.isStraight(state.level[person], state.x[person], state.z[person], this.door.x, this.door.z, 0.26, parties.mayCross[party], parties.hadCross[party])
  }

  /** Puts the open door that is nearest into this.door, with the place beside it where there is room; false without one */
  private findTramDoor(person: number, stop: number) {
    const { state, watch, network, space } = this.parts
    const { waits } = network.ends[stop]
    if (!waits) throw new Error('A stop without places to wait')
    const { door } = this
    if (!watch.traffic?.findOpenDoor(stop, state.x[person], state.z[person], door)) return false
    const reach = findTramStep({ space, door, waits })
    if (reach < 0) return false
    door.x = door.insideX + (door.x - door.insideX) * reach
    door.z = door.insideZ + (door.z - door.insideZ) * reach
    return true
  }

  /** On one of the places beside the track or kerb, looking at it */
  private waitAtStop(person: number, party: number, place: number) {
    const { network, parties, steering, state } = this.parts
    const { at, waits } = network.ends[parties.goal[party]]
    if (!at || !waits) throw new Error('A stop without places to wait')
    const [x, z] = waits[this.findFreeWait(person, waits, party * 7 + place)]
    this.approach(person, party, x, z, 0)
    if (Math.hypot(steering.wishX[person], steering.wishZ[person]) < 0.05) this.turnTo(person, Math.atan2(at[0] - state.x[person], state.z[person] - at[1]))
  }

  /** The first place from here on where nobody else stands */
  private findFreeWait(person: number, waits: number[][], first: number) {
    for (let k = 0; k < waits.length; k++) {
      const wait = (first + k) % waits.length
      if (!this.isCrowded(waits[wait][0], waits[wait][1], 0.5, person)) return wait
    }
    return first % waits.length
  }

  /** Once all are inside */
  private finish(party: number) {
    const { parties, doorways, state, keeper, grid } = this.parts
    let left = 0
    for (let place = 0; place < parties.count[party]; place++) {
      const person = parties.member(party, place)
      if (doorways.mode[person] !== modes.gone) left++
      else if (state.active[person] === 1) {
        state.active[person] = 0
        grid.remove(person)
      }
    }
    if (left === 0) keeper.release(party)
  }

  // ---------- the leader

  private lead(person: number, party: number, seconds: number) {
    const { state, parties, route, steering, network, watch, space } = this.parts
    const x = state.x[person]
    const z = state.z[person]
    if (parties.leaveTrail(party, x, z)) parties.stuck[party] = 0
    route.follow(party, x, z)
    let speed = this.findSpeed(party)
    route.aim(party, 1.1 + speed)
    const mayGo = this.watchCrossing(person, party, seconds, speed)
    if (mayGo) route.aim(party, 1.1 + speed)
    if (route.isEnd && this.arrive(person, party)) return
    if (this.missedCrossing(person, party, speed)) {
      parties.heldAt[party] = network.crossing[parties.edge[party]]
      // back to the kerb: a crossing may begin close to the rails
      const back = parties.at[party]
      steering.choose(person, x - route.dirX * back, z - route.dirZ * back, Math.min(back * 1.3, 0.9), watch.traffic?.vehicles)
      return
    }
    parties.dirX[party] = route.dirX
    parties.dirZ[party] = route.dirZ
    const far = Math.hypot(route.x - x, route.z - z)
    const isHeld = parties.heldAt[party] >= 0
    if (!isHeld && this.fetch(person, party, seconds)) return
    if (isHeld || route.isEnd) speed = Math.min(speed, far * 1.3)
    else speed = this.waitForOthers(party, speed, seconds)
    if (network.crossing[parties.edge[party]] >= 0 && space.crossingAt(x, z) >= 0) speed = Math.max(speed, this.findSpeed(party)) * 1.15
    const side = this.findSide(party, isHeld)
    if (speed > 0.3 && !isHeld) parties.stuck[party] += seconds
    if (isHeld && (far < 0.5 || far < 2.2 && this.isCrowded(route.x, route.z, 0.8, person))) {
      steering.rest(person)
      if (far > 0.3) this.turnTo(person, Math.atan2(route.x - x, -(route.z - z)))
    } else {
      const aimX = route.x - route.dirZ * side
      const aimZ = route.z + route.dirX * side
      steering.choose(person, aimX, aimZ, speed, watch.traffic?.vehicles)
      if (!isHeld && !route.isEnd && route.heldAt < 0 && Math.hypot(aimX - x, aimZ - z) < 0.3) route.takeAim(party)
    }
    if (parties.stuck[party] > 7) this.freeStuck(party, seconds)
  }

  /** Metres per second of the slowest on this ground in this weather */
  private findSpeed(party: number) {
    const { parties, ground, network, state } = this.parts
    const kind = network.kind[parties.edge[party]]
    const isElderly = state.age[parties.member(party, 0)] === ages.elder
    return parties.pace[party] * (isElderly ? ground.elderlyPace[kind] : ground.pace[kind])
  }

  /** Slows down for those behind, for those still in the door, and while a dog sniffs */
  private waitForOthers(party: number, speed: number, seconds: number) {
    const { parties, doorways, state } = this.parts
    const leader = parties.member(party, 0)
    let farthest = 0
    for (let place = 1; place < parties.count[party]; place++) {
      const person = parties.member(party, place)
      if (doorways.mode[person] === modes.inside || doorways.mode[person] === modes.comingOut) farthest = Math.max(farthest, waitsAt - 1)
      farthest = Math.max(farthest, Math.hypot(state.x[person] - state.x[leader], state.z[person] - state.z[leader]))
    }
    if (farthest > waitsAt) {
      parties.stuck[party] += seconds
      return 0
    }
    if (parties.kinds[party] === 'dog' && this.isSniffing(party, seconds)) return 0
    return farthest > slowsAt ? speed * 0.55 : speed
  }

  /** Goes back for somebody who has been out of reach for long; true while on the way there */
  private fetch(person: number, party: number, seconds: number) {
    const { parties, doorways, state, space } = this.parts
    if (parties.fetches[party] === 0 && parties.stuck[party] < fetchesAfter) return false
    let lost = -1
    let farthest = parties.fetches[party] === 1 ? fetchedAt : waitsAt
    for (let place = 1; place < parties.count[party]; place++) {
      const other = parties.member(party, place)
      const far = Math.hypot(state.x[other] - state.x[person], state.z[other] - state.z[person])
      if (doorways.mode[other] !== modes.free || far <= farthest) continue
      farthest = far
      lost = other
    }
    const isLost = lost >= 0 && space.crossingAt(state.x[person], state.z[person]) < 0
    parties.fetches[party] = isLost ? 1 : 0
    if (!isLost) return false
    parties.stuck[party] += seconds
    this.approach(person, party, state.x[lost], state.z[lost], 0.3)
    if (parties.stuck[party] > 30) this.freeStuck(party, seconds)
    return true
  }

  private isSniffing(party: number, seconds: number) {
    const { parties, random, space, state } = this.parts
    const leader = parties.member(party, 0)
    if (parties.pause[party] > 0) {
      parties.pause[party] -= seconds
      return true
    }
    parties.timer[party] -= seconds
    if (parties.timer[party] > 0 || space.crossingAt(state.x[leader], state.z[leader]) >= 0) return false
    parties.timer[party] = 20 + random() * 50
    parties.pause[party] = 3 + random() * 6
    return true
  }

  /** Metres to the right of the way, less where it is narrow; those who wait at a kerb spread along it */
  private findSide(party: number, isHeld: boolean) {
    const { parties, route, space, network } = this.parts
    const level = network.level[route.edge]
    let side = isHeld ? (parties.side[party] - 0.6) * 4 : parties.side[party]
    if (route.isEnd && !isHeld) return 0
    for (let attempt = 0; attempt < 2; attempt++) {
      const x = route.x - route.dirZ * side
      const z = route.z + route.dirX * side
      // whoever waits beside a crossing that lies askew must not end up on it
      if (space.room(level, x, z) > 0.42 && !(isHeld && level === 0 && space.crossingAt(x, z) >= 0)) return side
      side *= 0.45
    }
    return 0
  }

  /** Asks for leave at the next crossing; true if it was just given, so that the aim changes */
  private watchCrossing(person: number, party: number, seconds: number, speed: number) {
    const { parties, route, watch, space, state } = this.parts
    const { mayCross, hadCross, heldAt, held } = parties
    const crossing = route.nextCrossing
    if (crossing < 0) {
      heldAt[party] = -1
      return false
    }
    const isOpen = watch.isOpen(crossing, speed * 1.15)
    if (crossing === mayCross[party]) {
      // leave given some seconds ago ends if a car or red comes before the first step
      if (!isOpen && space.crossingAt(state.x[person], state.z[person]) < 0) mayCross[party] = -1
      return false
    }
    const isNear = Math.hypot(route.x - state.x[person], route.z - state.z[person]) < kerbReach
    heldAt[party] = isNear ? crossing : -1
    if (!isNear) return false
    held[party] += seconds
    if (isOpen && this.areTogether(party)) {
      hadCross[party] = mayCross[party]
      mayCross[party] = crossing
      heldAt[party] = -1
      held[party] = 0
      return true
    }
    if (held[party] > peopleSettings.patience) this.turnBack(party)
    return false
  }

  /** Whether the leader has leave, but stopped before the first step until something came */
  private missedCrossing(person: number, party: number, speed: number) {
    const { parties, network, watch, space, state } = this.parts
    const crossing = network.crossing[parties.edge[party]]
    if (crossing < 0 || parties.at[party] > 1.2 || state.level[person] === 1) return false
    // on a crossing beside this one it is better to go on than to rest on the street
    const here = space.crossingAt(state.x[person], state.z[person])
    return (here < 0 || here === crossing) && !watch.isOpen(crossing, speed * 1.15)
  }

  private areTogether(party: number) {
    const { parties, state, doorways } = this.parts
    const leader = parties.member(party, 0)
    for (let place = 1; place < parties.count[party]; place++) {
      const person = parties.member(party, place)
      if (doorways.mode[person] !== modes.free || Math.hypot(state.x[person] - state.x[leader], state.z[person] - state.z[leader]) > waitsAt) return false
    }
    return true
  }

  /** Where the strips of two crossings without signals overlap, leave for the one that the leader is on counts for the next one too */
  private passOverlap(party: number) {
    const { parties, space, state, network } = this.parts
    const leader = parties.member(party, 0)
    const may = parties.mayCross[party]
    if (may < 0 || state.level[leader] === 1 || space.crossingAt(state.x[leader], state.z[leader]) !== may) return
    const next = space.crossingAt(state.x[leader] + parties.dirX[party] * 0.85, state.z[leader] + parties.dirZ[party] * 0.85)
    if (next < 0 || next === may || network.crossings[next].hasSignals) return
    parties.hadCross[party] = may
    parties.mayCross[party] = next
  }

  private freeStuck(party: number, seconds: number) {
    const { parties, random, keeper } = this.parts
    this.passOverlap(party)
    if (parties.stuck[party] < 7 + seconds * 1.5) parties.side[party] = random() * 1.4 - 0.7
    if (parties.stuck[party] > 60 && !keeper.isPartySeen(party)) keeper.release(party)
    else if (parties.stuck[party] % 30 < seconds) this.turnBack(party)
  }

  /** Goes back to where the party came from, as soon as the way there is known */
  private turnBack(party: number) {
    const { parties, network, tables, route } = this.parts
    const edge = parties.edge[party]
    const table = tables.find(network.ends[parties.origin[party]].node, parties.avoidsStairs[party] === 1)
    if (table < 0) return false
    const node = parties.isForward[party] === 1 ? network.to[edge] : network.from[edge]
    const last = parties.table[party]
    const goal = parties.goal[party]
    parties.table[party] = table
    parties.goal[party] = parties.origin[party]
    parties.origin[party] = goal
    if (node === route.goalNode(party) || !route.begin(party, node)) {
      parties.table[party] = last
      parties.origin[party] = parties.goal[party]
      parties.goal[party] = goal
      return false
    }
    parties.held[party] = 0
    parties.heldAt[party] = -1
    return true
  }

  // ---------- at the goal

  /** True once the leader is at the goal */
  private arrive(person: number, party: number) {
    const { parties, route, state, network, keeper, random } = this.parts
    const far = Math.hypot(route.x - state.x[person], route.z - state.z[person])
    const { kind } = network.ends[parties.goal[party]]
    if (far > (kind === 'tram' || kind === 'bus' ? 5 : kind === 'edge' || kind === 'playground' ? 1.4 : 0.9) && !(parties.stuck[party] > 3 && far < 2)) return false
    if (kind === 'edge') {
      keeper.release(party)
      return true
    }
    const isStay = kind === 'bench' || kind === 'playground' || kind === 'bus'
    parties.state[party] = isStay ? partyStates.staying : partyStates.entering
    parties.timer[party] = parties.kinds[party] === 'dog' ? 10 + random() * 20 : 60 + random() * 300
    this.parts.steering.rest(person)
    return true
  }

  private passStay(party: number, seconds: number) {
    const { parties, doorways, weather, network, keeper } = this.parts
    const isRough = weather.rain > 0.15 || weather.snowfall > 0.5
    parties.timer[party] -= isRough ? seconds * 8 : seconds
    if (parties.timer[party] > 0) return
    // no buses run, so whoever waited long enough is gone once nobody looks, and goes home only after a long time
    if (network.ends[parties.goal[party]].kind === 'bus') {
      if (!keeper.isPartySeen(party)) keeper.release(party)
      else if (parties.timer[party] < -longestWait && this.turnHome(party)) parties.state[party] = partyStates.going
      return
    }
    for (let place = 0; place < parties.count[party]; place++) if (doorways.mode[parties.member(party, place)] !== modes.free) return
    if (this.turnHome(party)) parties.state[party] = partyStates.going
  }

  private turnHome(party: number) {
    const { parties, network, tables, route, random } = this.parts
    const from = route.goalNode(party)
    const table = tables.find(network.ends[parties.origin[party]].node, parties.avoidsStairs[party] === 1)
    if (table < 0) return false
    const goal = parties.goal[party]
    parties.goal[party] = parties.origin[party]
    parties.origin[party] = goal
    parties.table[party] = table
    if (!route.begin(party, from)) throw new Error(`No way back from end ${goal}`)
    parties.stuck[party] = 0
    parties.timer[party] = 20 + random() * 40
    return true
  }

  private stay(person: number, party: number, place: number) {
    const { parties, network, state, doorways, steering, random, weather, ground } = this.parts
    const goal = parties.goal[party]
    const { kind, inside, node } = network.ends[goal]
    if (kind === 'bus') {
      this.waitAtStop(person, party, place)
      return
    }
    const leader = parties.member(party, 0)
    const isPlaying = kind === 'playground' && (state.age[person] === ages.child || state.age[person] === ages.pupil)
    if (isPlaying && parties.timer[party] > 0) {
      const angle = Math.floor(parties.timer[party] / 4) * 2.4 + person
      const reach = 1.5 + (Math.floor(parties.timer[party] / 4 + person) % 3)
      this.approach(person, party, network.nodeX[node] + Math.cos(angle) * reach, network.nodeZ[node] + Math.sin(angle) * reach, 0.2)
      return
    }
    const isSeat = kind === 'bench' && place < 2 && state.age[person] !== ages.dog && parties.kinds[party] !== 'dog' && weather.rain < 0.05 && weather.temperature > 0 && ground.depth[wayKinds.path] < 0.02
    if (isSeat && parties.timer[party] > 20 && !this.isBenchTaken(party, goal)) {
      const dx = inside[0] - network.nodeX[node]
      const dz = inside[1] - network.nodeZ[node]
      const size = Math.max(Math.hypot(dx, dz), 0.1)
      const aside = parties.count[party] > 1 ? (place === 0 ? 0.36 : -0.36) : 0
      const x = network.nodeX[node] + (dz / size) * aside
      const z = network.nodeZ[node] - (dx / size) * aside
      if (Math.hypot(x - state.x[person], z - state.z[person]) > 0.4) this.approach(person, party, x, z, 0.3)
      else doorways.start(person, modes.sittingDown, goal, state.x[person], state.z[person], inside[0] + (dz / size) * aside, inside[1] - (dx / size) * aside)
      return
    }
    if (place === 0 || Math.hypot(state.x[leader] - state.x[person], state.z[leader] - state.z[person]) < 1.3 || random() < 0.02) steering.rest(person)
    else this.approach(person, party, state.x[leader], state.z[leader], 0)
  }

  private isBenchTaken(party: number, goal: number) {
    const { parties, network, grid, state } = this.parts
    for (let other = 0; other < parties.capacity; other++) if (other !== party && parties.state[other] === partyStates.staying && parties.goal[other] === goal) return true
    const [x, z] = network.ends[goal].inside
    const count = grid.collect(x, z, 1, this.found)
    for (let i = 0; i < count; i++) {
      const other = this.found[i]
      if (parties.state[state.party[other]] === partyStates.standing && Math.hypot(state.x[other] - x, state.z[other] - z) < 0.9) return true
    }
    return false
  }

  /** Straight to a place near by, slower on the last metre */
  private approach(person: number, party: number, x: number, z: number, least: number) {
    const { state, steering, watch } = this.parts
    const far = Math.hypot(x - state.x[person], z - state.z[person])
    const speed = Math.min(this.findSpeed(party), Math.max(far * 1.2, least))
    if (far < 0.25 && least === 0) steering.rest(person)
    else steering.choose(person, x, z, speed, watch.traffic?.vehicles)
  }

  // ---------- the others

  /** Beside the leader where there is room, otherwise in the leader's steps */
  private accompany(person: number, party: number, place: number) {
    const { state, parties, steering, watch } = this.parts
    const leader = parties.member(party, 0)
    const pace = this.findSpeed(party)
    const dirX = parties.dirX[party]
    const dirZ = parties.dirZ[party]
    const dx = state.x[leader] - state.x[person]
    const dz = state.z[leader] - state.z[person]
    const lead = state.speed[leader]
    if (this.findSlot(person, party, place, leader)) {
      const toX = this.door.x - state.x[person]
      const toZ = this.door.z - state.z[person]
      const behind = toX * dirX + toZ * dirZ
      const off = Math.hypot(toX, toZ)
      if (lead < 0.1 && off < 0.35) {
        steering.rest(person)
        return
      }
      const speed = lead < 0.1 ? Math.min(off * 1.3, pace) : Math.min(Math.max(lead + behind * 0.9, 0.15), pace * 1.5 + 0.3)
      const ahead = lead * 0.9
      steering.choose(person, this.door.x + dirX * ahead, this.door.z + dirZ * ahead, speed, watch.traffic?.vehicles)
      return
    }
    const far = Math.hypot(dx, dz)
    const keep = 0.75 * place + (state.load[leader] === loads.pram ? 0.2 : 0)
    if (far < keep + 0.1 && lead < 0.1) {
      steering.rest(person)
      return
    }
    this.pickTrail(person, party, place)
    steering.choose(person, this.door.x, this.door.z, Math.min(Math.max(lead + (far - keep) * 0.8, 0), pace * 1.5 + 0.3), watch.traffic?.vehicles)
  }

  /** Writes the place beside the leader into door; false where it is too narrow or something is between */
  private findSlot(person: number, party: number, place: number, leader: number) {
    const { state, parties, space } = this.parts
    if (state.level[person] !== state.level[leader]) return false
    const isDog = state.age[person] === ages.dog
    const isSmall = state.age[person] === ages.child
    // left of the leader first, the third one to the right; a dog runs a little ahead and from side to side
    const wander = isDog ? Math.sin(state.x[leader] * 0.31 + state.z[leader] * 0.27) : 0
    const side = isDog ? wander * 1.1 : (place === 1 ? -1 : 1) * (isSmall ? 0.5 : 0.62)
    const ahead = isDog ? 0.9 : 0
    const dirX = parties.dirX[party]
    const dirZ = parties.dirZ[party]
    const x = state.x[leader]
    const z = state.z[leader]
    this.door.x = x - dirZ * side + dirX * ahead
    this.door.z = z + dirX * side + dirZ * ahead
    const may = parties.mayCross[party]
    const had = parties.hadCross[party]
    const level = state.level[person]
    if (space.room(level, this.door.x + dirX * 0.6, this.door.z + dirZ * 0.6) < 0.32 || space.room(level, this.door.x, this.door.z) < 0.32) return false
    return space.isStraight(level, state.x[person], state.z[person], this.door.x, this.door.z, 0.27, may, had)
  }

  /** Writes the nearest step of the leader that can be reached straight ahead into door */
  private pickTrail(person: number, party: number, place: number) {
    const { state, parties, space } = this.parts
    const { trailX, trailZ, trailCount } = parties
    const x = state.x[person]
    const z = state.z[person]
    for (let back = place; back < Math.min(trailCount[party], trailLength); back++) {
      const at = parties.trailAt(party, back)
      if (!space.isStraight(state.level[person], x, z, trailX[at], trailZ[at], 0.26, parties.mayCross[party], parties.hadCross[party])) continue
      this.door.x = trailX[at]
      this.door.z = trailZ[at]
      return
    }
    let nearest = Infinity
    for (let back = 0; back < trailCount[party]; back++) {
      const at = parties.trailAt(party, back)
      const distance = Math.hypot(trailX[at] - x, trailZ[at] - z)
      if (distance >= nearest) continue
      nearest = distance
      this.door.x = trailX[at]
      this.door.z = trailZ[at]
    }
  }

  // ---------- small things

  /** Bridges and ground are changed where both are at the same height */
  private pickLevel(person: number, party: number) {
    const { state, parties, network, space, floor } = this.parts
    const leader = parties.member(party, 0)
    const wanted = state.place[person] === 0 ? network.level[parties.edge[party]] : state.level[leader]
    if (state.level[person] === wanted) return
    const x = state.x[person]
    const z = state.z[person]
    if (space.room(wanted, x, z) < 0.24 || Math.abs(floor.height(0, x, z) - floor.height(1, x, z)) > 0.45) return
    state.level[person] = wanted
  }

  private pickCover(person: number) {
    const { state, weather } = this.parts
    const { umbrellas, umbrellaFrom, umbrellaWindMost, hoodFrom } = peopleSettings.rain
    const age = state.age[person]
    const share = age === ages.child || age === ages.dog || state.load[person] === loads.pram ? 0 : age === ages.pupil ? umbrellas * 0.5 : umbrellas
    const isBad = weather.rain > hoodFrom || weather.snowfall > 0.15 || weather.temperature < -8 || weather.wind > 11
    if (weather.rain > umbrellaFrom * (0.7 + state.taste[person]) && weather.wind < umbrellaWindMost && state.taste[person] < share) state.nextCover[person] = covers.umbrella
    else state.nextCover[person] = isBad && age !== ages.dog ? covers.hood : covers.none
  }

  /** Stands or sits at a spot; whoever was pushed aside goes back */
  private keepPlace(person: number, party: number, place: number) {
    const { parties, doorways, steering } = this.parts
    const at = party * mostMembers + place
    if (doorways.mode[person] === modes.seated) {
      steering.rest(person)
      return
    }
    this.approach(person, party, parties.placeX[at], parties.placeZ[at], 0)
    if (Math.hypot(steering.wishX[person], steering.wishZ[person]) < 0.05) this.turnTo(person, parties.placeHeading[at])
  }

  /** Turns somebody who stands */
  private turnTo(person: number, heading: number) {
    this.parts.state.facing[person] = heading
  }
}
