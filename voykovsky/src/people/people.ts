import type { Area } from '../world/area'
import { local } from '../place/local'
import { createRandom } from '../geometry/create-random'
import { CrossingWatch } from './crossing-watch'
import { Doorways } from './doorways'
import { Parties } from './parties'
import { PartyKeeper } from './party-keeper'
import { PartyWalk } from './party-walk'
import { PeopleGrid } from './people-grid'
import { isInWay } from './is-in-way'
import { peopleSettings } from './people-settings'
import { PeopleState } from './people-state'
import { RouteFollower } from './route-follower'
import { RouteTables } from './route-tables'
import type { Viewer } from './sight'
import { StandingPeople } from './standing-people'
import { Steering } from './steering'
import type { Lane, StreetTraffic, TramDoor, VehicleList } from './street-traffic'
import { TramBridges } from './tram-bridges'
import { TripPlanner } from './trip-planner'
import type { WalkField } from './walk-field'
import { WalkFloor } from './walk-floor'
import type { WalkNetwork } from './walk-network'
import { WalkSpace } from './walk-space'
import { WalkingGround } from './walking-ground'
import { WalkingMotion } from './walking-motion'
import type { WalkingWeather } from './walking-weather'

/** Seconds between two decisions of a person, and nodes of the network that are looked at per picture for new ways */
const decisionTime = 0.2
const nodesPerUpdate = 120
/** Metres kept free around a vehicle that has just jumped, and seconds of its way ahead */
const spare = 0.6
const stopsIn = 4

/** People who walk through the area. The app writes viewer and weather, calls update() once per picture and draws state */
export class People {
  readonly state = new PeopleState(peopleSettings.capacity)
  readonly viewer: Viewer = { x: 0, y: 0, z: 0, heading: 0, halfAngle: 0.8, isWalking: true, canSee: undefined }
  /** Write into it and call followWeather(), see read-walking-weather.ts */
  readonly weather: WalkingWeather = { hour: 12, isWeekend: false, temperature: 15, wind: 2, rain: 0, snowfall: 0, ice: 0, puddles: 0, flood: 0, clearedSnow: 0, troddenSnow: 0, drivenSnow: 0, openSnow: 0 }
  /** People on every crossing and waiting at it, by its number */
  readonly crossings: CrossingWatch
  private network: WalkNetwork
  private field: WalkField
  private random: () => number
  private parties = new Parties(peopleSettings.capacity)
  private grid = new PeopleGrid(peopleSettings.capacity)
  private ground = new WalkingGround()
  private planner: TripPlanner
  private tables: RouteTables
  private space: WalkSpace
  private keeper: PartyKeeper
  private standing: StandingPeople
  private walk: PartyWalk
  private motion: WalkingMotion
  private bridges: TramBridges
  /** Prices that the route tables were made with, all in one number */
  private priced = -1
  private cursor = 0
  /** Decisions that are due, with the rest of the last picture */
  private due = 0
  /** Seconds since each person decided */
  private since = new Float32Array(peopleSettings.capacity)

  constructor({ area, network, field, seed }: { area: Area; network: WalkNetwork; field: WalkField; seed: number }) {
    const { state, parties, grid, viewer, ground, weather } = this
    const random = createRandom(seed)
    const space = new WalkSpace({ network, field })
    const floor = new WalkFloor(area)
    const doorways = new Doorways(state, network.ends.length)
    const tables = new RouteTables({ network, goals: network.ends.map(({ node }) => node) })
    const route = new RouteFollower({ network, tables, parties })
    const watch = new CrossingWatch(network)
    const bridges = new TramBridges({ area, floor })
    const steering = new Steering({ state, parties, space, grid, viewer, bridges })
    this.random = random
    this.network = network
    this.field = field
    this.space = space
    this.tables = tables
    this.crossings = watch
    this.bridges = bridges
    this.planner = new TripPlanner({ network, random })
    this.keeper = new PartyKeeper({ state, parties, doorways, network, space, floor, grid, tables, route, planner: this.planner, watch, viewer, weather, random })
    this.standing = new StandingPeople({ spots: local.standing, keeper: this.keeper, parties, weather, random })
    this.walk = new PartyWalk({ state, parties, doorways, network, space, floor, grid, tables, route, steering, watch, ground, keeper: this.keeper, weather, random })
    this.motion = new WalkingMotion({ state, parties, steering, doorways, space, floor, ground, grid, viewer })
    this.followWeather()
  }

  /** How many are out now, and how many should be */
  get count() {
    return this.keeper.count
  }

  get target() {
    return this.keeper.target
  }

  setTraffic(traffic: StreetTraffic) {
    this.crossings.traffic = traffic
    this.planner.hasTrams = traffic.hasTrams
  }

  /** Call after weather was written, once per second is enough */
  followWeather() {
    this.ground.follow(this.weather)
    this.field.setWater(this.weather)
    let priced = 0
    for (let kind = 0; kind < this.ground.prices.length; kind++) priced = priced * 3 + Math.round(this.ground.prices[kind] * 8)
    if (priced === this.priced) return
    this.priced = priced
    this.tables.setPrices(this.ground.prices)
  }

  /** Puts everybody in place at once; for the start, before the first picture is shown */
  settle() {
    this.keeper.settle(this.standing)
  }

  /** Once per picture, after cars and trams have moved and before anything is culled */
  update(elapsed: number) {
    const seconds = Math.min(elapsed, 0.1)
    if (seconds <= 0) return
    this.crossings.update(seconds)
    this.tables.update(nodesPerUpdate)
    this.keeper.update(seconds)
    this.standing.update(seconds)
    this.decide(seconds)
    this.move(seconds)
  }

  /** One party that gets off; false once all slots are taken, or if chance found no way from this stop */
  alight(stop: number, door: TramDoor) {
    return this.keeper.alight(stop, door)
  }

  /** After vehicles have changed their places in a jump: whoever is under or right before one is taken away */
  clearWay(vehicles: VehicleList) {
    const { state, keeper } = this
    for (let person = 0; person < state.capacity; person++) {
      if (state.active[person] === 1 && this.isInTheWay(person, vehicles)) keeper.release(state.party[person])
    }
  }

  /** Metres from a vehicle to the nearest person in the lane that it sweeps, now or within a second; Infinity without one */
  findRoomAhead({ x, z, heading, halfWidth, reach }: Lane) {
    const { state } = this
    const wayX = Math.sin(heading)
    const wayZ = -Math.cos(heading)
    let nearest = Infinity
    for (let person = 0; person < state.capacity; person++) {
      if (state.active[person] === 0) continue
      const dx = state.x[person] - x
      const dz = state.z[person] - z
      const along = dx * wayX + dz * wayZ
      if (along < 0 || along > reach || along >= nearest || state.doorway[person] > 0.5 || state.level[person] === 1) continue
      const beside = dz * wayX - dx * wayZ
      const drift = state.vz[person] * wayX - state.vx[person] * wayZ
      const isIn = Math.abs(beside) < halfWidth + 0.35 || Math.abs(beside + drift) < halfWidth + 0.35 || beside * (beside + drift) < 0
      if (isIn && !this.bridges.isBelow(state.x[person], state.z[person])) nearest = along
    }
    return nearest
  }

  private isInTheWay(person: number, vehicles: VehicleList) {
    const { state } = this
    if (state.level[person] === 1 || this.bridges.isBelow(state.x[person], state.z[person])) return false
    return isInWay({ vehicles, east: state.x[person], south: state.z[person], spare, stopsIn })
  }

  private decide(seconds: number) {
    const { state, since } = this
    for (let person = 0; person < state.capacity; person++) since[person] += seconds
    this.due += (state.capacity * seconds) / decisionTime
    const turns = Math.min(Math.floor(this.due), state.capacity)
    this.due -= turns
    for (let i = 0; i < turns; i++) {
      this.cursor = (this.cursor + 1) % state.capacity
      if (state.party[this.cursor] < 0) continue
      this.walk.decide(this.cursor, Math.min(since[this.cursor], 0.5))
      since[this.cursor] = 0
    }
  }

  private move(seconds: number) {
    const { state, parties, network, crossings, space } = this
    for (let person = 0; person < state.capacity; person++) {
      if (state.active[person] === 0) continue
      const party = state.party[person]
      this.motion.move(person, network.kind[parties.edge[party]], seconds, this.random())
      if (parties.heldAt[party] >= 0) crossings.waiting[parties.heldAt[party]]++
      const crossing = state.level[person] === 0 ? space.crossingAt(state.x[person], state.z[person]) : -1
      if (crossing >= 0) crossings.walking[crossing]++
    }
  }
}
