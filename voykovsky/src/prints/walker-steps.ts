import type { PeopleLayer } from '../crowd/people-layer'
import type { Weather } from '../weather/weather'
import { findDrag } from './find-drag'
import { findStepDepth } from './find-step-depth'
import type { Step } from './step'
import { WetSoles } from './wet-soles'

/** Metres that a foot has to come down away from its last print, for people whose feet are planned and for those whose steps are only counted */
const apart = { planned: 0.08, counted: 0.25 }
/** Metres from the visitor within which steps leave prints */
const within = 60
/** For people whose feet nobody plans: how far ahead of the body a foot lands as a share of the stride, metres beside the middle line, and how far toes turn out, as in crowd/foot-planner.ts */
const counted = { ahead: 0.24, aside: 0.075, out: 0.1 }
/** Length of a shoe as a share of the height, and age of a dog */
const shoe = 0.165
/** Metres that a standing foot sinks on before its print is drawn again */
const deeper = 0.01
const dog = 4

/** Notes every foot that people put down: exactly where the drawn foot stands, and for people behind the visitor's back where their round of steps has it */
export class WalkerSteps {
  private layer: PeopleLayer
  private weather: Weather
  private soles: WetSoles
  /** Place of the last print of every foot */
  private lastX: Float32Array
  private lastZ: Float32Array
  /** Metres that each foot had sunk in there; the snow under a foot may be known only after it stands */
  private lastSunk: Float32Array
  private phase: Float32Array
  private turn: Int32Array
  private isPlanned: Uint8Array
  private shape = { heel: 0, tip: 0 }
  private step: Step = { x: 0, z: 0, yaw: 0, length: 0.3, side: 1, depth: 0, drag: 0, wet: 0 }

  constructor({ layer, weather }: { layer: PeopleLayer; weather: Weather }) {
    const { capacity } = layer.people.state
    this.layer = layer
    this.weather = weather
    this.soles = new WetSoles({ walkers: capacity, weather })
    this.lastX = new Float32Array(capacity * 2).fill(1e6)
    this.lastZ = new Float32Array(capacity * 2).fill(1e6)
    this.lastSunk = new Float32Array(capacity * 2)
    this.phase = new Float32Array(capacity)
    this.turn = new Int32Array(capacity).fill(-1)
    this.isPlanned = new Uint8Array(capacity)
  }

  /** Call once per picture after the people; note() gets the same object every time */
  update({ x, z, note }: { x: number; z: number; note: (step: Step) => void }) {
    const { people: { state }, crowd: { picker } } = this.layer
    this.isPlanned.fill(0)
    for (let i = 0; i < picker.count; i++) this.isPlanned[picker.chosen[i]] = 1
    for (let person = 0; person < state.capacity; person++) {
      const before = this.phase[person]
      const isKnown = this.turn[person] === state.turn[person]
      this.phase[person] = state.phase[person]
      this.turn[person] = state.turn[person]
      if (state.active[person] === 0 || state.age[person] === dog || state.level[person] > 0 || state.doorway[person] > 0.5) continue
      if (Math.abs(state.x[person] - x) > within || Math.abs(state.z[person] - z) > within) continue
      if (this.isPlanned[person] === 1) this.followFeet(person, note)
      else if (isKnown && state.speed[person] > 0) this.countSteps(person, before, note)
    }
  }

  private followFeet(person: number, note: (step: Step) => void) {
    const { crowd } = this.layer
    const { feet } = crowd
    for (let side = 0; side < 2; side++) {
      const foot = person * 2 + side
      if (feet.down[foot] === 0) continue
      if (this.isAtLast(foot, feet.spotX[foot], feet.spotZ[foot], apart.planned) && feet.sunk[foot] < this.lastSunk[foot] + deeper) continue
      crowd.measureShoe(person, this.shape)
      const { heel, tip } = this.shape
      const yaw = feet.yaw[foot]
      const middle = (tip - heel) / 2
      this.keep({ foot, x: feet.spotX[foot], z: feet.spotZ[foot], yaw, middle, length: heel + tip, sunk: feet.sunk[foot] }, note)
    }
  }

  private countSteps(person: number, before: number, note: (step: Step) => void) {
    const { state } = this.layer.people
    for (let side = 0; side < 2; side++) {
      const now = (state.phase[person] + side * 0.5) % 1
      const last = (before + side * 0.5) % 1
      if (now >= last || (now - last + 1) % 1 > 0.5) continue
      const foot = person * 2 + side
      const heading = state.heading[person]
      const ahead = state.stride[person] * (counted.ahead - now)
      const aside = counted.aside * (side === 0 ? 1 : -1) * (state.height[person] / 1.75)
      const x = state.x[person] + Math.sin(heading) * ahead - Math.cos(heading) * aside
      const z = state.z[person] - Math.cos(heading) * ahead - Math.sin(heading) * aside
      if (this.isAtLast(foot, x, z, apart.counted)) continue
      const length = state.height[person] * shoe
      this.keep({ foot, x, z, yaw: Math.PI - heading + counted.out * (side === 0 ? 1 : -1), middle: length * 0.25, length, sunk: state.wade[person] }, note)
    }
  }

  private isAtLast(foot: number, x: number, z: number, far: number) {
    return Math.abs(x - this.lastX[foot]) < far && Math.abs(z - this.lastZ[foot]) < far
  }

  private keep({ foot, x, z, yaw, middle, length, sunk }: { foot: number; x: number; z: number; yaw: number; middle: number; length: number; sunk: number }, note: (step: Step) => void) {
    const { step, layer, weather } = this
    this.lastX[foot] = x
    this.lastZ[foot] = z
    this.lastSunk[foot] = sunk
    step.x = x + Math.sin(yaw) * middle
    step.z = z + Math.cos(yaw) * middle
    step.yaw = yaw
    step.length = length
    step.side = foot % 2 === 0 ? 1 : -1
    step.wet = this.soles.step(foot >> 1, layer.field.isWet(x, z))
    step.depth = findStepDepth({ sunk, weather })
    step.drag = findDrag({ depth: step.depth, length })
    note(step)
  }
}
