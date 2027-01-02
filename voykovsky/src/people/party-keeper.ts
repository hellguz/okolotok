import type { CrossingWatch } from './crossing-watch'
import { countPeople } from './count-people'
import { type Doorways, modes } from './doorways'
import { findTramStep } from './find-tram-step'
import { isInWay } from './is-in-way'
import { mostMembers, type Parties, partyStates } from './parties'
import { ages, type PartyKind, partyMembers } from './party-kinds'
import type { PeopleGrid } from './people-grid'
import { peopleSettings } from './people-settings'
import { covers, loads, type PeopleState } from './people-state'
import { pickPartyKind } from './pick-party-kind'
import type { RouteFollower } from './route-follower'
import type { RouteTables } from './route-tables'
import { moveToLane } from './move-to-lane'
import { isSeen, type Viewer } from './sight'
import type { TramDoor } from './street-traffic'
import type { TripPlanner } from './trip-planner'
import { type EndKind, wayKinds } from './walk-network-file'
import type { WalkFloor } from './walk-floor'
import type { WalkNetwork } from './walk-network'
import type { WalkSpace } from './walk-space'
import type { WalkingWeather } from './walking-weather'

/** Seconds between two parties that set out */
const pause = 0.35
/** Parties that may wait for their way to be found at the same time */
const mostPlanning = 6
/** Metres between those who are put on their way one behind the other */
const gap = 0.85
/** Metres kept free around a car or tram and seconds of its way ahead, for those who are put on their way and for those who step out of a door */
const clear = { onWay: { spare: 0.6, stopsIn: 4 }, atDoor: { spare: 0.3, stopsIn: 1 } }

/** Where one stands or sits; heading in radians clockwise from north */
export interface StandingPlace { x: number; z: number; heading: number; isSeated: boolean }

export interface KeeperParts {
  state: PeopleState
  parties: Parties
  doorways: Doorways
  network: WalkNetwork
  space: WalkSpace
  floor: WalkFloor
  grid: PeopleGrid
  tables: RouteTables
  route: RouteFollower
  planner: TripPlanner
  watch: CrossingWatch
  viewer: Viewer
  weather: WalkingWeather
  random: () => number
}

/** Keeps as many people outside as hour and weather ask for: they come out of doors and in at the edges, or are put on their way where nobody looks */
export class PartyKeeper {
  /** People who have a slot, also those still behind a door */
  count = 0
  target = 0
  /** Those of count who stand at a spot; they come on top of the ones who walk */
  private standing = 0
  /** A pavement, for what people who stand have under their feet */
  private pavement: number
  /** True while everybody is put in place at the start and nobody watches */
  private isSettling = false
  private parts: KeeperParts
  private door: TramDoor = { x: 0, z: 0, insideX: 0, insideZ: 0 }
  private freePeople: Int16Array
  private freePeopleCount: number
  private freeParties: Int16Array
  private freePartyCount: number
  private planning = 0
  private untilNext = 0
  private cursor = 0
  private found = new Int16Array(8)

  constructor(parts: KeeperParts) {
    this.parts = parts
    this.freePeople = Int16Array.from({ length: parts.state.capacity }, (_, i) => parts.state.capacity - 1 - i)
    this.freePeopleCount = parts.state.capacity
    this.freeParties = Int16Array.from({ length: parts.parties.capacity }, (_, i) => parts.parties.capacity - 1 - i)
    this.freePartyCount = parts.parties.capacity
    this.pavement = Math.max(parts.network.kind.indexOf(wayKinds.footway), 0)
  }

  update(seconds: number) {
    this.target = this.findTarget()
    this.untilNext -= seconds
    if (this.planning > 0) this.startPlanned(seconds)
    if (this.count > this.target * 1.12 + 4) this.takeAway()
    if (this.count >= this.target || this.planning >= mostPlanning) return
    // after a jump in time the place fills up out of sight, faster than doors allow
    if (this.count < this.target * 0.85) this.invite(true)
    else if (this.untilNext <= 0) {
      this.untilNext = pause
      this.invite(false)
    }
  }

  /** Fills the place at once, for the start behind the loading screen */
  settle(standing: { settle: () => void }) {
    this.isSettling = true
    standing.settle()
    this.target = this.findTarget()
    for (let attempt = 0; attempt < this.target * 6 && this.count < this.target; attempt++) {
      this.invite(true)
      this.parts.tables.update(Infinity)
      this.startPlanned(0)
    }
    this.isSettling = false
  }

  /** Puts a party on its places at a spot; false if there is no slot, no room, or somebody would see it */
  stand({ kind, spot, level, places }: { kind: PartyKind; spot: number; level: number; places: StandingPlace[] }) {
    const { parties, state, space, floor, grid, doorways } = this.parts
    for (const { x, z, isSeated } of places) {
      if (!isSeated && (space.room(level, x, z) < peopleSettings.body.room || space.crossingAt(x, z) >= 0 && level === 0)) return false
      if (this.isTaken(x, z) || this.isWatched(x, floor.height(level, x, z), z)) return false
    }
    const party = this.take(kind)
    if (party < 0) return false
    parties.state[party] = partyStates.standing
    parties.spot[party] = spot
    parties.edge[party] = this.pavement
    this.standing += places.length
    places.forEach(({ x, z, heading, isSeated }, place) => {
      const person = parties.member(party, place)
      const at = party * mostMembers + place
      parties.placeX[at] = state.x[person] = x
      parties.placeZ[at] = state.z[person] = z
      parties.placeHeading[at] = state.heading[person] = heading
      state.level[person] = level
      state.y[person] = floor.height(level, x, z)
      state.doorway[person] = 0
      state.active[person] = 1
      if (isSeated) {
        state.seat[person] = 1
        doorways.change(person, modes.seated)
      }
      grid.put(person, x, z)
    })
    return true
  }

  /** Somebody gets off a tram; false if all slots are taken or there is no place to step to */
  alight(stop: number, door: TramDoor) {
    const { planner, state, parties, doorways, weather, network, space } = this.parts
    const { waits } = network.ends[stop]
    if (!waits) throw new Error('A stop without places to wait')
    const reach = findTramStep({ space, door, waits })
    if (reach < 0 || !planner.planFrom(stop)) return false
    const x = door.insideX + (door.x - door.insideX) * reach
    const z = door.insideZ + (door.z - door.insideZ) * reach
    const kind = pickPartyKind({ weather, random: this.parts.random })
    const party = this.create(kind === 'dog' ? 'adult' : kind)
    if (party < 0) return false
    for (let place = 0; place < parties.count[party]; place++) {
      const person = parties.member(party, place)
      doorways.start(person, modes.inside, stop, x, z, door.insideX, door.insideZ)
      state.x[person] = door.insideX
      state.z[person] = door.insideZ
    }
    return true
  }

  /** Takes a party out of the world; whoever calls this makes sure that nobody watches */
  release(party: number) {
    const { state, parties, grid, doorways } = this.parts
    if (parties.state[party] === partyStates.planning) this.planning--
    if (parties.state[party] === partyStates.standing) this.standing -= parties.count[party]
    parties.spot[party] = -1
    for (let place = 0; place < parties.count[party]; place++) {
      const person = parties.member(party, place)
      doorways.change(person, modes.free)
      state.active[person] = 0
      state.party[person] = -1
      grid.remove(person)
      this.freePeople[this.freePeopleCount++] = person
      parties.members[party * mostMembers + place] = -1
    }
    this.count -= parties.count[party]
    parties.count[party] = 0
    parties.state[party] = partyStates.free
    this.freeParties[this.freePartyCount++] = party
  }

  isPartySeen(party: number) {
    const { state, parties } = this.parts
    for (let place = 0; place < parties.count[party]; place++) {
      const person = parties.member(party, place)
      if (state.active[person] === 1 && this.isWatched(state.x[person], state.y[person], state.z[person])) return true
    }
    return false
  }

  /** Whether somebody already stands so near that bodies would touch */
  private isTaken(x: number, z: number) {
    const { grid, state } = this.parts
    const count = grid.collect(x, z, 1, this.found)
    for (let i = 0; i < count; i++) if (Math.hypot(state.x[this.found[i]] - x, state.z[this.found[i]] - z) < 0.42) return true
    return false
  }

  private findTarget() {
    return Math.min(countPeople(this.parts.weather) + this.standing, peopleSettings.capacity)
  }

  private isWatched(x: number, y: number, z: number) {
    return !this.isSettling && isSeen(this.parts.viewer, x, y, z)
  }

  /** Whether a car or tram stands at a place or is about to come over it */
  private isBlocked({ x, z, spare, stopsIn }: { x: number; z: number; spare: number; stopsIn: number }) {
    const { traffic } = this.parts.watch
    return traffic !== undefined && isInWay({ vehicles: traffic.vehicles, east: x, south: z, spare, stopsIn })
  }

  private invite(isOnTheWay: boolean) {
    const { planner, weather, random, parties, network, floor } = this.parts
    const kind = pickPartyKind({ weather, random })
    if (!planner.plan(kind, weather)) return
    const { node, kind: from } = network.ends[planner.origin]
    if (!isOnTheWay && from === 'tram') return
    const x = network.nodeX[node]
    const z = network.nodeZ[node]
    // nobody steps out of thin air at the edge while the visitor looks there from not too far
    if (!isOnTheWay && !isDoor(from) && Math.hypot(x - this.parts.viewer.x, z - this.parts.viewer.z) < 150 && this.isWatched(x, floor.height(0, x, z), z)) return
    const party = this.create(kind)
    if (party >= 0) parties.begin[party] = isOnTheWay ? 0.05 + random() * 0.9 : 0
  }

  /** Slots and traits for a new party, which then waits for its way */
  private create(kind: PartyKind) {
    const { parties, planner, tables, network } = this.parts
    const party = this.take(kind)
    if (party < 0) return -1
    parties.state[party] = partyStates.planning
    parties.origin[party] = planner.origin
    parties.goal[party] = planner.goal
    parties.avoidsStairs[party] = kind === 'pram' || kind === 'elder' || kind === 'elders' ? 1 : 0
    parties.table[party] = tables.find(network.ends[planner.goal].node, parties.avoidsStairs[party] === 1)
    this.planning++
    return party
  }

  /** Slots and traits for the members of a party, which has nothing to do yet */
  private take(kind: PartyKind) {
    const { parties, state, random } = this.parts
    const members = partyMembers[kind]
    if (this.freePartyCount === 0 || this.freePeopleCount < members.length) return -1
    const party = this.freeParties[--this.freePartyCount]
    parties.resetWay(party)
    parties.kinds[party] = kind
    parties.count[party] = members.length
    parties.side[party] = 0.35 + random() * 0.55
    parties.timer[party] = kind === 'dog' ? 15 + random() * 40 : 0
    parties.begin[party] = 0
    parties.trailCount[party] = 0
    parties.pace[party] = Infinity
    for (let place = 0; place < members.length; place++) {
      const person = this.freePeople[--this.freePeopleCount]
      parties.members[party * mostMembers + place] = person
      state.party[person] = party
      state.place[person] = place
      this.dress(person, members[place], place, kind)
      if (members[place] !== ages.dog) parties.pace[party] = Math.min(parties.pace[party], state.pace[person])
    }
    this.count += members.length
    return party
  }

  private dress(person: number, age: number, place: number, kind: PartyKind) {
    const { state, random, doorways } = this.parts
    const { pace, spread, steps } = peopleSettings
    state.turn[person]++
    state.look[person] = Math.floor(random() * 65536)
    state.age[person] = age
    state.height[person] = heights[age] + (random() + random() - 1) * heightSpreads[age]
    state.pace[person] = pace[age] * (1 + (random() + random() - 1) * spread)
    state.taste[person] = random()
    state.phase[person] = random()
    state.stride[person] = state.height[person] * steps[age] * 2
    state.speed[person] = state.vx[person] = state.vz[person] = 0
    state.slip[person] = state.seat[person] = state.level[person] = state.wade[person] = state.care[person] = 0
    state.cover[person] = state.nextCover[person] = covers.none
    state.coverOpen[person] = 0
    state.load[person] = pickLoad(age, place, kind, random())
    state.active[person] = 0
    doorways.mode[person] = modes.free
  }

  /** Parties whose way has been found set out */
  private startPlanned(seconds: number) {
    const { parties, tables, network } = this.parts
    for (let party = 0; party < parties.capacity; party++) {
      if (parties.state[party] !== partyStates.planning) continue
      const goal = network.ends[parties.goal[party]].node
      parties.table[party] = tables.find(goal, parties.avoidsStairs[party] === 1)
      parties.stuck[party] += seconds
      if (parties.table[party] < 0) continue
      if (this.start(party)) this.planning--
      else this.release(party)
    }
  }

  private start(party: number) {
    const { parties, route, network, state, doorways } = this.parts
    const end = network.ends[parties.origin[party]]
    const first = parties.member(party, 0)
    const length = route.measure(party, end.node)
    if (length < 5 || !route.begin(party, end.node)) return false
    parties.stuck[party] = 0
    if (parties.begin[party] > 0) return this.putOnWay(party, length * parties.begin[party])
    if (!isDoor(end.kind) && end.kind !== 'tram') return this.putOnWay(party, gap * parties.count[party])
    if (doorways.mode[first] !== modes.inside && this.isBlocked({ x: network.nodeX[end.node], z: network.nodeZ[end.node], ...clear.atDoor })) return false
    parties.state[party] = partyStates.leaving
    if (doorways.mode[first] === modes.inside) return true
    const { door } = this
    door.x = network.nodeX[end.node]
    door.z = network.nodeZ[end.node]
    door.insideX = end.inside[0]
    door.insideZ = end.inside[1]
    if (end.kind === 'metro') moveToLane(door, -1)
    for (let place = 0; place < parties.count[party]; place++) {
      const person = parties.member(party, place)
      state.x[person] = door.insideX
      state.z[person] = door.insideZ
      doorways.start(person, modes.inside, parties.origin[party], door.x, door.z, door.insideX, door.insideZ)
    }
    return true
  }

  /** Puts everyone of a party on the route, one behind the other, if there is room and nobody would see it */
  private putOnWay(party: number, metres: number) {
    const { parties, route, state, network, space, floor, grid } = this.parts
    route.skip(party, metres)
    const count = parties.count[party]
    const kind = network.kind[parties.edge[party]]
    if (parties.at[party] < gap * (count - 1) + 0.1 || kind === wayKinds.crossing || kind === wayKinds.steps) return false
    const level = network.level[parties.edge[party]]
    const isEdge = parties.begin[party] === 0
    for (let place = 0; place < count; place++) {
      route.aim(party, -gap * place)
      if (space.room(level, route.x, route.z) < peopleSettings.body.room || grid.collect(route.x, route.z, 1, this.found) > 0 || space.crossingAt(route.x, route.z) >= 0) return false
      if (level === 0 && this.isBlocked({ x: route.x, z: route.z, ...clear.onWay })) return false
      if (!isEdge && this.isWatched(route.x, floor.height(level, route.x, route.z), route.z)) return false
    }
    parties.state[party] = partyStates.going
    for (let place = count - 1; place >= 0; place--) {
      const person = parties.member(party, place)
      route.aim(party, -gap * place)
      state.x[person] = route.x
      state.z[person] = route.z
      state.level[person] = level
      state.y[person] = floor.height(level, route.x, route.z)
      state.heading[person] = Math.atan2(route.dirX, -route.dirZ)
      state.doorway[person] = 0
      state.active[person] = 1
      parties.dirX[party] = route.dirX
      parties.dirZ[party] = route.dirZ
      parties.leaveTrail(party, route.x, route.z)
      grid.put(person, route.x, route.z)
    }
    return true
  }

  /** When far fewer people should be out, some leave where nobody looks; one party is looked at per picture */
  private takeAway() {
    const { parties } = this.parts
    this.cursor = (this.cursor + 1) % parties.capacity
    if (parties.state[this.cursor] === partyStates.going && !this.isPartySeen(this.cursor)) this.release(this.cursor)
  }
}

/** Metres in the order of ages, and by how much people differ */
const heights = [1.71, 1.12, 1.42, 1.64, 0.5]
const heightSpreads = [0.15, 0.14, 0.16, 0.12, 0.18]

function isDoor(kind: EndKind) {
  return kind === 'home' || kind === 'door' || kind === 'shop' || kind === 'metro'
}

function pickLoad(age: number, place: number, kind: PartyKind, chance: number) {
  if (age === ages.dog || age === ages.child) return loads.none
  if (place === 0 && kind === 'pram') return loads.pram
  if (place === 0 && kind === 'dog') return loads.lead
  if (age === ages.pupil) return chance < 0.8 ? loads.backpack : loads.none
  if (age === ages.elder) return chance < 0.35 ? loads.stick : chance < 0.7 ? loads.bag : loads.none
  return chance < 0.4 ? loads.bag : chance < 0.6 ? loads.backpack : chance < 0.68 ? loads.phone : loads.none
}
