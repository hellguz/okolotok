import { Color, MathUtils, Vector3 } from 'three/webgpu'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { beamWays, moverRows, tailReach } from '../rendering/mover-light'
import type { StreetLamps } from '../rendering/street-lamps'
import type { MoverGroup } from './mover-group'
import type { MovingThing } from './moving-thing'

/** Metres in front of a mover where most of its light falls; nearness counts from there */
const ahead = 8
/** Metres that another mover has to be nearer to take over a place, so that two do not swap all the time */
const loyalty = 4
/** Seconds in which lamps fade in and out with their place */
const fadeTime = 0.4
/** Metres before the end of their reach over which lamps fade */
const softEnd = 12

interface Slot { thing: MovingThing; fade: number; isWanted: boolean }

/** Gives the few places for moving light to the nearest movers with lamps */
export class MoverLamps {
  private lamps: StreetLamps
  private environment: Environment
  private slots: Slot[] = []
  private numbers = new Float32Array(config.movers.lights * moverRows * 4)
  private people = new Float32Array(config.movers.mostPeople * 4)
  private tones = { warm: new Color(config.moverLamps.warm), cool: new Color(config.moverLamps.cool) }
  private lit = new Vector3()
  private front = new Vector3()
  private tail = new Vector3()
  private way = new Vector3()
  private back = new Vector3()

  constructor({ lamps, environment }: { lamps: StreetLamps; environment: Environment }) {
    this.lamps = lamps
    this.environment = environment
  }

  /** Whether headlamps shine in this picture */
  get isLit() {
    return this.lamps.moverCount.value > 0
  }

  update({ things, people, position, seconds }: { things: MovingThing[]; people?: MoverGroup; position: Vector3; seconds: number }) {
    const night = Math.min(this.environment.uniforms.lamps.value, 1)
    if (night <= 0) {
      this.slots = []
      if (this.lamps.moverCount.value > 0) this.lamps.showMovers({ numbers: this.numbers, count: 0 })
      return
    }
    this.share({ things, position, seconds })
    if (this.slots.length + this.lamps.moverCount.value === 0) return
    this.slots.forEach((slot, i) => this.write({ slot, at: i * moverRows * 4, position, night }))
    this.lamps.showMovers({ numbers: this.numbers, count: this.slots.length })
    this.showPeople(people)
  }

  /** People stand in the way of headlamps, see mover-light.ts */
  private showPeople(people?: MoverGroup) {
    const count = people?.count ?? 0
    for (let i = 0; people && i < count; i++) {
      const { x, y, z, height } = people.members[i]
      this.people[i * 4] = x
      this.people[i * 4 + 1] = y
      this.people[i * 4 + 2] = z
      this.people[i * 4 + 3] = height
    }
    this.lamps.showPeople({ numbers: this.people, count })
  }

  forget(thing: MovingThing) {
    this.slots = this.slots.filter((slot) => slot.thing !== thing)
    if (this.slots.length === 0) this.lamps.showMovers({ numbers: this.numbers, count: 0 })
  }

  /** Whoever loses a place fades out before the next one gets it */
  private share({ things, position, seconds }: { things: MovingThing[]; position: Vector3; seconds: number }) {
    const wanted = things
      .filter((thing) => thing.parts.lamps && thing.headlamps > 0)
      .map((thing) => ({ thing, distance: this.distanceTo({ thing, position }) - (this.slots.some((slot) => slot.thing === thing) ? loyalty : 0) }))
      .filter(({ distance }) => distance < config.moverLamps.farthest)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, config.movers.lights)
      .map(({ thing }) => thing)
    for (const slot of this.slots) {
      slot.isWanted = wanted.includes(slot.thing)
      slot.fade = MathUtils.clamp(slot.fade + ((slot.isWanted ? 1 : -1) * seconds) / fadeTime, 0, 1)
    }
    this.slots = this.slots.filter(({ isWanted, fade, thing }) => isWanted || (fade > 0 && things.includes(thing)))
    for (const thing of wanted) {
      if (this.slots.length === config.movers.lights) return
      if (!this.slots.some((slot) => slot.thing === thing)) this.slots.push({ thing, fade: 0, isWanted: true })
    }
  }

  private distanceTo({ thing: { parts: { lamps } }, position }: { thing: MovingThing; position: Vector3 }) {
    if (!lamps) return Infinity
    return this.lit.set(lamps.front.x + ahead, 0, 0).applyMatrix4(lamps.follows.matrixWorld).distanceTo(position)
  }

  /** See moverRows for the order of the numbers */
  private write({ slot: { thing, fade }, at, position, night }: { slot: Slot; at: number; position: Vector3; night: number }) {
    const { parts: { lamps: set }, headlamps, isBraking } = thing
    if (!set) throw new Error('A mover without lamps has a place for them')
    const { front, tail, way, back, numbers } = this
    const { reach, power, farthest, tail: usual, brake } = config.moverLamps
    const { matrixWorld } = set.follows
    front.set(set.front.x, set.front.y, 0).applyMatrix4(matrixWorld)
    way.setFromMatrixColumn(matrixWorld, 0)
    const level = Math.hypot(way.x, way.z)
    const [x, z] = [way.x / level, way.z / level]
    const share = fade * night * MathUtils.smoothstep(farthest - this.distanceTo({ thing, position }), 0, softEnd)
    const light = share * headlamps * power * (set.power ?? 1)
    const { r, g, b } = this.tones[set.tone]
    numbers.set([front.x, front.y, front.z, reach, x, way.y / level, z, set.front.gap, r * light, g * light, b * light, set.tail ? share * (isBraking ? brake : usual) : 0], at)
    // metres along the mover, not along the ray
    numbers.set(beamWays.map((turn) => this.lamps.findFreeWay({ x: front.x, z: front.z, height: set.front.y, way: [x - z * turn, z + x * turn], most: reach })), at + 12)
    if (!set.tail) return
    const { matrixWorld: rear } = set.tail.follows ?? set.follows
    tail.set(set.tail.x, set.tail.y, 0).applyMatrix4(rear)
    back.setFromMatrixColumn(rear, 0).setY(0).normalize().negate()
    const free = this.lamps.findFreeWay({ x: tail.x, z: tail.z, height: set.tail.y, way: [back.x, back.z], most: tailReach })
    numbers.set([tail.x, tail.y, tail.z, free, back.x, back.z, 0, 0], at + 16)
  }
}
