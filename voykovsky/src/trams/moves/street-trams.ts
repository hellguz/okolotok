import { findDoorShare } from './find-door-share'
import { findOrigin } from './find-origin'
import type { CrossingsAndStops, PeopleAround, StandingFloors, TramDoor, VehicleList } from './people-around'
import { placeBodies, type BodyPlace } from './place-bodies'
import { routePaths, type PathName } from './route-list'
import type { RunningTram } from './running-trams'
import type { TrackPath } from './track-path'
import type { TramPlace, TramTraffic } from './tram-traffic'

/** Metres from the side of the tram to people who are about to board, and to those just inside */
const sides = { outside: 0.5, inside: 0.85 }
/** Doors count as open for people while they stay so for this many seconds */
const staysOpen = 7
/** Seconds after the stop when the first party gets off, between two parties, and most parties. Guess */
const leaving = { first: 3.4, every: 1.3, most: 4 }
/** Metres that a tram is on a crossing before and after the line across it */
const margin = 1.5
/** Seconds for which trams outside the area are looked at */
const comingSoon = 40

/** What people on foot want to know about trams, by the numbers of walk-network.json: bodies to keep out of, doors, and time to cross */
export class StreetTrams {
  private readonly trams: TramPlace[] = []
  private readonly bodies: BodyPlace[] = Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, lean: 0, rest: 0 }))
  private readonly door: TramDoor = { x: 0, z: 0, insideX: 0, insideZ: 0 }
  /** For every way the end of the walk network at each of its stops, or -1 */
  private readonly ends = new Map<string, number[]>()
  /** For every crossing the metres at which a way passes it */
  private readonly passes: { path: PathName; metres: number }[][]

  constructor(private readonly traffic: TramTraffic, { ends, crossings }: CrossingsAndStops) {
    for (const [name, { stops }] of Object.entries(routePaths)) {
      this.ends.set(name, stops.map(({ at: [x, z] }) => ends.findIndex(({ kind, at }) => kind === 'tram' && at !== undefined && Math.hypot(at[0] - x, at[1] - z) < 1)))
    }
    this.passes = crossings.map(({ a, b }) => Object.keys(routePaths).flatMap((path) => findPasses({ path: traffic.running.pathOf(path), a, b }).map((metres) => ({ path, metres }))))
  }

  get hasTrams() {
    return this.traffic.isShown
  }

  /** Adds one entry per body after those already in the list */
  writeVehicles(list: VehicleList) {
    const count = this.traffic.readAt({ out: this.trams })
    for (let i = 0; i < count; i++) for (const { x, z, heading, halfLength, halfWidth } of this.trams[i].boxes) {
      const at = list.count
      if (at === list.x.length) throw new Error('The list of vehicles is too short for the trams')
      list.count++
      list.x[at] = x
      list.z[at] = z
      list.heading[at] = heading + Math.PI / 2
      list.halfLength[at] = halfLength
      list.halfWidth[at] = halfWidth
      list.speed[at] = this.trams[i].speed
    }
  }

  /** Lists the floors of the trams that stand at stops, for the feet of who boards */
  writeFloors(floors: StandingFloors) {
    floors.clear()
    if (!this.hasTrams) return
    for (const tram of this.traffic.running.list) {
      if (tram.moment.stop < 0) continue
      this.lay(tram)
      const { bodies, treads } = tram.type
      for (let i = 0; i < bodies.length; i++) {
        const { x, y, z, yaw } = this.bodies[i]
        const away = (bodies[i].from + bodies[i].to) / 2 - findOrigin(bodies[i])
        floors.add({ x: x + Math.cos(yaw) * away, y, z: z - Math.sin(yaw) * away, yaw, half: (bodies[i].to - bodies[i].from) / 2, treads })
      }
    }
  }

  /** The open door nearest to a place, for the number of an end of the kind tram. False when there is none that stays open for some seconds */
  findOpenDoor(stop: number, x: number, z: number, door: TramDoor) {
    if (!this.hasTrams) return false
    for (const tram of this.traffic.running.list) {
      const { moment, run } = tram
      if (moment.stop < 0 || moment.until < staysOpen || this.endOf(run.path, moment.stop) !== stop || findDoorShare(moment) < 1) continue
      this.lay(tram)
      let least = Infinity
      for (const { at } of tram.type.doors) {
        this.placeDoor({ tram, at })
        const away = Math.hypot(this.door.x - x, this.door.z - z)
        if (away >= least) continue
        least = away
        Object.assign(door, this.door)
      }
      return true
    }
    return false
  }

  /** Seconds until a tram is on a crossing, 0 while one is; Infinity when none comes or the coming one gives way */
  secondsToVehicle(crossing: number) {
    let least = Infinity
    if (!this.hasTrams) return least
    const passes = this.passes[crossing]
    if (passes.length === 0) return least
    for (const { path, metres } of passes) {
      for (const tram of this.traffic.running.list) if (tram.run.path === path) least = Math.min(least, secondsUntil({ tram, metres }))
    }
    if (least < comingSoon) return least
    this.traffic.running.forEachComing({ ahead: comingSoon, visit: ({ path, leaves }, times) => {
      for (const pass of passes) {
        if (pass.path !== path) continue
        const leg = times.legs.findIndex(({ to }) => pass.metres <= to)
        if (leg >= 0) least = Math.min(least, leaves[leg] + times.timeAt({ leg, metres: pass.metres - 14 }) - this.traffic.clock.seconds)
      }
    } })
    return least
  }

  /** Call once per picture after the trams: lets people off where doors are open */
  letOff({ alight }: { alight: PeopleAround['alight'] }) {
    if (!this.hasTrams) return
    for (const tram of this.traffic.running.list) {
      const { moment: { stop, since, until }, run, letOff } = tram
      if (stop < 0 || until < staysOpen || since < leaving.first + letOff * leaving.every || letOff > (run.id * 7 + stop * 3) % leaving.most) continue
      tram.letOff++
      const end = this.endOf(run.path, stop)
      if (end < 0) continue
      this.lay(tram)
      const { doors } = tram.type
      this.placeDoor({ tram, at: doors[(run.id + letOff * 3) % doors.length].at })
      alight(end, this.door)
    }
  }

  private endOf(path: string, stop: number) {
    const ends = this.ends.get(path)
    if (!ends) throw new Error(`There is no way ${path}`)
    return ends[stop]
  }

  private lay({ type, path, moment: { metres } }: RunningTram) {
    placeBodies({ type, path, metres, out: this.bodies })
  }

  /** Into this.door; the bodies have to be laid before */
  private placeDoor({ tram: { type }, at }: { tram: RunningTram; at: number }) {
    const { bodies, door } = this
    const index = type.bodies.findIndex(({ from, to }) => at >= from && at <= to)
    const { x, z, yaw } = bodies[index]
    const away = at - findOrigin(type.bodies[index])
    const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)]
    const [outside, inside] = [type.width / 2 + sides.outside, type.width / 2 - sides.inside]
    door.x = x + cos * away + sin * outside
    door.z = z - sin * away + cos * outside
    door.insideX = x + cos * away + sin * inside
    door.insideZ = z - sin * away + cos * inside
  }
}

function findPasses({ path, a, b }: { path: TrackPath; a: readonly number[]; b: readonly number[] }) {
  const [east, south] = [b[0] - a[0], b[1] - a[1]]
  const length = Math.hypot(east, south)
  const place = { x: 0, y: 0, z: 0, lean: 0, wire: 0, softY: 0, softLean: 0 }
  const found: number[] = []
  let before = 0
  for (let metres = 0; metres <= path.length; metres += 0.5) {
    path.place(metres, place)
    const [x, z] = [place.x - a[0], place.z - a[1]]
    const side = (x * south - z * east) / length
    const along = (x * east + z * south) / length
    // short crossings end at the rails, so a little beyond their ends counts too
    if (metres > 0 && side * before < 0 && Math.abs(side - before) < 1 && along > -1.5 && along < length + 1.5) found.push(metres)
    before = side
  }
  return found
}

function secondsUntil({ tram: { run, times, moment, own, rate, type, isYielding }, metres }: { tram: RunningTram; metres: number }) {
  const half = type.length / 2 + margin
  if (moment.metres - half > metres) return Infinity
  if (moment.metres + half >= metres) return 0
  if (isYielding) return Infinity
  const reached = metres - half
  const leg = times.legs.findIndex(({ to }) => reached <= to)
  return leg < 0 ? Infinity : (run.leaves[leg] + times.timeAt({ leg, metres: reached }) - own) / Math.max(rate, 1)
}
