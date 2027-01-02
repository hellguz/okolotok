import { Group, type BufferGeometry } from 'three/webgpu'
import type { Sight } from '../../culling/sight'
import type { Environment } from '../../environment/environment'
import type { Movers } from '../../movers/movers'
import { moversSeen } from '../../rendering/movers-seen'
import type { GlyphSet } from '../../signs/glyph-set'
import { createTramMaterials } from '../create-tram-materials'
import type { TramModel } from '../tram'
import { findDoorShare } from './find-door-share'
import { findTramMoment, type TramMoment } from './find-tram-moment'
import { findTurns, type Turn } from './find-turns'
import { isSlippery } from './is-slippery'
import { findOrigin } from './find-origin'
import { placeBodies, type BodyPlace } from './place-bodies'
import type { TramKindName, TramKinds, TramRun } from './plan-day'
import type { planTrams, TramDay } from './plan-trams'
import { routePaths, tramLines, type PathName } from './route-list'
import { RunningTrams, type RunningTram } from './running-trams'
import type { RailPlace } from './track-path'
import { TramCar, type TramSurroundings } from './tram-car'
import { TramClock } from './tram-clock'
import type { TramType } from './tram-type'

/** A body as a box on the ground: its middle, its direction in radians from east to south, half its length and width */
export interface TramBox { x: number; y: number; z: number; heading: number; halfLength: number; halfWidth: number }
/** One tram at a moment. stop is the stop where it stands, next the coming one; doors is 0 to 1; seconds are Infinity where nothing comes */
export interface TramPlace { id: number; kind: TramKindName; line: string; boxes: TramBox[]; speed: number; doors: number; stop: string | undefined; leavesIn: number; next: string | undefined; arrivesIn: number }

type PlanInput = Parameters<typeof planTrams>[0]
interface Options { types: Record<TramKindName, TramType>; glyphs: GlyphSet; environment: Environment; sight: Sight; movers: Movers; day: TramDay; kinds: TramKinds; plan: (input: PlanInput) => Promise<TramDay> }

const height = 4.2

/** All trams of the area. Their day is planned beforehand, so where one is follows from the time and its delay; only those in sight are posed */
export class TramTraffic {
  readonly group = new Group()
  readonly clock: TramClock
  /** Trams under way with their delays; its lanes know who trams brake for */
  readonly running: RunningTrams
  /** How often all trams have changed their places at once: with the hour, with a new plan, and unseen after half an hour */
  jumps = 0
  private readonly cars: TramCar[] = []
  private readonly materials: ReturnType<typeof createTramMaterials>
  private readonly models = new Map<TramType, TramModel>()
  private readonly signs = new Map<string, BufferGeometry>()
  private readonly surroundings: TramSurroundings = { night: 0, slush: 0 }
  private readonly moment: TramMoment = { metres: 0, speed: 0, stop: -1, since: 0, until: 0, next: -1, arrivesIn: 0 }
  private readonly place: RailPlace = { x: 0, y: 0, z: 0, lean: 0, wire: 0, softY: 0, softLean: 0 }
  private readonly box = { west: 0, east: 0, bottom: 0, top: 0, north: 0, south: 0 }
  private readonly cylinder = { x: 0, z: 0, radius: 0, top: 0 }
  private readonly bodies: BodyPlace[] = Array.from({ length: 4 }, () => ({ x: 0, y: 0, z: 0, yaw: 0, pitch: 0, lean: 0, rest: 0 }))
  private readonly turns = new Map<PathName, Turn[]>()
  private readonly lent = new Map<TramRun, TramCar>()
  private day: TramDay
  private coming: TramDay | undefined = undefined
  private kinds: TramKinds
  private shownKinds: TramKinds
  private isSlippery: boolean
  private isPlanning = false
  private isSeen = false

  constructor(private readonly options: Options) {
    this.materials = createTramMaterials({ environment: options.environment })
    this.kinds = options.kinds
    this.shownKinds = options.kinds
    this.isSlippery = isSlippery(options.environment)
    this.day = options.day
    this.running = new RunningTrams(options.types, options.day)
    for (const name of options.day.ways.keys()) this.turns.set(name, findTurns(this.running.pathOf(name)))
    this.clock = new TramClock(options.environment.settings.hour)
    this.group.name = 'trams'
    if (tramLines.length === 0) return
    // the shaders of all trams are made with the first ones, which the first picture may take away again
    for (const kind of ['modern', 'old'] as const) this.group.add(this.addCar({ kind, line: 0 }).group)
  }

  /** False while the layer is switched off; trams then stand nowhere */
  get isShown() {
    return this.group.parent !== null
  }

  /** Which kinds run from now on */
  choose(kinds: TramKinds) {
    this.kinds = kinds
    void this.planAgain()
  }

  /** Call once per picture, after sight and environment */
  update(delta: number) {
    moversSeen.trams = 0
    if (!this.isShown) {
      // or their shadows would stay
      for (const car of this.cars) if (car.isSeen) this.hide(car)
      return
    }
    const { environment, sight } = this.options
    const { uniforms, settings } = environment
    if (isSlippery(environment) !== this.isSlippery && !this.isPlanning) {
      this.isSlippery = !this.isSlippery
      void this.planAgain()
    }
    const hasJumped = this.clock.update({ delta, hour: settings.hour, isSeen: this.isSeen })
    if (hasJumped) this.jumps++
    if (this.coming && (hasJumped || !this.isSeen)) this.follow(this.coming)
    this.surroundings.night = Math.max(1 - uniforms.daylight.value, Math.min(uniforms.lamps.value, 1))
    this.surroundings.slush = Math.min(uniforms.slush.value, 1)
    const { seconds } = this.clock
    this.running.advance(seconds)
    for (const car of this.cars) if (car.run ? !this.isUnderWay(car.run) : car.group.parent) this.release(car)
    this.isSeen = false
    for (const tram of this.running.list) this.move({ tram, delta, sight })
  }

  /** Writes all trams into the list as they are now, or as they will be some seconds ahead, and returns their number. Entries are used again, so read them at once. The list may start empty */
  readAt({ ahead = 0, out }: { ahead?: number; out: TramPlace[] }) {
    if (!this.isShown) return 0
    const { running, moment } = this
    running.advance(this.clock.seconds)
    let count = 0
    for (const { run, times, own, rate, isHeld } of running.list) {
      if (!findTramMoment({ run, times, seconds: own + (isHeld ? 0 : ahead * Math.min(rate, 1)), out: moment })) continue
      if (count === out.length) out.push(createPlace())
      this.describe({ run, rate: isHeld ? 0 : Math.min(rate, 1), out: out[count++] })
    }
    if (ahead > 0) running.forEachComing({ ahead, visit: (run, times) => {
      if (!findTramMoment({ run, times, seconds: this.clock.seconds + ahead, out: moment })) return
      if (count === out.length) out.push(createPlace())
      this.describe({ run, rate: 1, out: out[count++] })
    } })
    return count
  }

  private describe({ run, rate, out }: { run: TramRun; rate: number; out: TramPlace }) {
    const { moment, bodies } = this
    const type = this.options.types[run.kind]
    const { stops } = routePaths[run.path]
    placeBodies({ type, path: this.running.pathOf(run.path), metres: moment.metres, out: bodies })
    out.id = run.id
    out.kind = run.kind
    out.line = tramLines[run.line].number
    out.speed = moment.speed * rate
    out.doors = moment.stop < 0 ? 0 : findDoorShare(moment)
    out.stop = moment.stop < 0 ? undefined : stops[moment.stop].name
    out.leavesIn = moment.stop < 0 ? Infinity : moment.until
    out.next = moment.next < 0 ? undefined : stops[moment.next].name
    out.arrivesIn = moment.arrivesIn
    while (out.boxes.length < type.bodies.length) out.boxes.push({ x: 0, y: 0, z: 0, heading: 0, halfLength: 0, halfWidth: 0 })
    out.boxes.length = type.bodies.length
    for (let i = 0; i < type.bodies.length; i++) {
      const { from, to } = type.bodies[i]
      const { x, y, z, yaw } = bodies[i]
      const box = out.boxes[i]
      const away = (from + to) / 2 - findOrigin(type.bodies[i])
      box.x = x + Math.cos(yaw) * away
      box.y = y
      box.z = z - Math.sin(yaw) * away
      box.heading = -yaw
      box.halfLength = (to - from) / 2
      box.halfWidth = type.width / 2
    }
  }

  private move({ tram, delta, sight }: { tram: RunningTram; delta: number; sight: Sight }) {
    const { run, path, moment: { metres, speed, stop }, times, own } = tram
    path.place(metres, this.place)
    const car = this.lent.get(run) ?? this.takeCar(run)
    if (!this.isInSight({ sight, length: tram.type.length })) {
      this.hide(car)
      return
    }
    this.isSeen = true
    moversSeen.trams++
    if (!car.isSeen) {
      car.isSeen = true
      car.group.visible = true
      this.group.add(car.group)
      car.pose({ path, metres: metres - tram.speed * delta })
      car.forgetPast()
    }
    car.pose({ path, metres })
    car.setDistance(sight.distanceToCell(this.box))
    const turns = this.turns.get(run.path)
    if (!turns) throw new Error(`Nobody has looked for turns on ${run.path}`)
    const brakes = tram.isYielding || tram.isHeld || (stop < 0 && findTramMoment({ run, times, seconds: own + 0.5, out: this.moment }) && this.moment.speed < speed - 0.15)
    car.signal({ moment: tram.moment, turns, seconds: this.clock.seconds, brakes, surroundings: this.surroundings })
  }

  private isInSight({ sight, length }: { sight: Sight; length: number }) {
    const { box, cylinder, place: { x, y, z } } = this
    const radius = length / 2 + 0.5
    box.west = x - radius
    box.east = x + radius
    box.north = z - radius
    box.south = z + radius
    box.bottom = y
    box.top = y + height
    if (!sight.framesCell(box)) return false
    cylinder.x = x
    cylinder.z = z
    cylinder.radius = radius
    cylinder.top = y + height
    return !sight.hidesCylinder(cylinder)
  }

  private isUnderWay(run: TramRun) {
    for (const tram of this.running.list) if (tram.run === run) return true
    return false
  }

  private takeCar(run: TramRun) {
    const car = this.cars.find((other) => !other.run && other.kind === run.kind) ?? this.addCar(run)
    car.lend({ run, sign: this.findSign(run) })
    this.lent.set(run, car)
    return car
  }

  private release(car: TramCar) {
    if (car.run) this.lent.delete(car.run)
    car.run = undefined
    this.hide(car)
  }

  private hide(car: TramCar) {
    car.isSeen = false
    // shadows and lamps of movers ask for this, not for the parent
    car.group.visible = false
    if (car.group.parent) this.group.remove(car.group)
  }

  private addCar({ kind, line }: { kind: TramKindName; line: number }) {
    const { types, glyphs, movers } = this.options
    const type = types[kind]
    const model = this.models.get(type) ?? type.build(glyphs)
    this.models.set(type, model)
    const car = new TramCar(kind, type, { model, materials: this.materials, sign: this.findSign({ kind, line }), movers })
    this.cars.push(car)
    return car
  }

  private findSign({ kind, line }: { kind: TramKindName; line: number }) {
    const key = `${kind} ${line}`
    const { types, glyphs } = this.options
    const sign = this.signs.get(key) ?? types[kind].buildSign({ glyphs, sign: tramLines[line] })
    this.signs.set(key, sign)
    return sign
  }

  /** Takes over a day; trams change their places, so nobody should be looking */
  private follow(day: TramDay) {
    this.coming = undefined
    this.jumps++
    for (const car of this.cars) this.release(car)
    this.running.follow(day)
    this.day = day
  }

  private async planAgain(): Promise<void> {
    if (this.isPlanning) return
    this.isPlanning = true
    const { kinds, isSlippery } = this
    const { types, plan } = this.options
    const day = await plan({ ways: this.day.ways, kinds, lengths: { modern: types.modern.length, old: types.old.length }, isSlippery })
    this.isPlanning = false
    // a choice of the panel shows at once, the weather may wait until no tram is seen
    if (kinds !== this.kinds) return this.planAgain()
    this.coming = day
    if (kinds !== this.shownKinds) this.follow(day)
    this.shownKinds = kinds
  }
}

function createPlace(): TramPlace {
  return { id: 0, kind: 'modern', line: '', boxes: [], speed: 0, doors: 0, stop: undefined, leavesIn: Infinity, next: undefined, arrivesIn: Infinity }
}
