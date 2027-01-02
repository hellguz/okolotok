import { config } from '../config'
import type { FootSnow } from '../crowd/foot-ground'
import type { WalkField } from '../people/walk-field'
import type { Weather } from '../weather/weather'
import type { Area } from '../world/area'
import { groundHeight } from '../world/ground-height'
import { findDrag } from './find-drag'
import { findStepDepth } from './find-step-depth'
import type { Step } from './step'
import { WetSoles } from './wet-soles'

/** Metres between two steps of somebody who walks and who runs, from the middle line to a foot, and length of the shoes */
const gait = { walk: 0.72, run: 1.15, aside: 0.075, shoe: 0.3 }
/** Radians by which toes point outwards */
const outwards = 0.1
/** A visitor who gets farther than this in one picture was set down somewhere else */
const jump = 1.2
/** As for the people of the simulation: share of the drawn snow that a foot sinks through, and metres at most */
const sinks = { share: 0.5, most: 0.26 }
/** Metres above the ground from which the visitor is on a bridge or on stairs */
const raised = 0.35

/** Steps of the visitor, whose feet nobody sees, from the way that the camera walks */
export class VisitorSteps {
  private area: Area
  private snow: FootSnow
  private weather: Weather
  private soles: WetSoles
  private x = NaN
  private z = NaN
  /** Metres since the last step, and the foot that comes next */
  private gone = 0
  private side = 1
  private step: Step = { x: 0, z: 0, yaw: 0, length: gait.shoe, side: 1, depth: 0, drag: 0, wet: 0 }

  constructor({ area, snow, weather }: { area: Area; snow: FootSnow; weather: Weather }) {
    this.area = area
    this.snow = snow
    this.weather = weather
    this.soles = new WetSoles({ walkers: 1, weather })
  }

  update({ position, isOnFoot, seconds, field, note }: { position: { x: number; y: number; z: number }; isOnFoot: boolean; seconds: number; field?: WalkField; note: (step: Step) => void }) {
    const { x, z } = position
    const [dx, dz] = [x - this.x, z - this.z]
    const far = Math.hypot(dx, dz)
    this.x = x
    this.z = z
    if (!isOnFoot || !(far < jump)) {
      this.gone = gait.walk / 2
      return
    }
    if (far < 1e-4) return
    this.gone += far
    const isRunning = far / Math.max(seconds, 1e-3) > (config.player.walkSpeed + config.player.runSpeed) / 2
    const pace = isRunning ? gait.run : gait.walk
    if (this.gone < pace) return
    this.gone = Math.min(this.gone - pace, pace / 2)
    this.side = -this.side
    if (position.y - config.player.eyeHeight - groundHeight({ area: this.area, x, z }) > raised) return
    this.put({ x, z, wayX: dx / far, wayZ: dz / far, field, note })
  }

  private put({ x, z, wayX, wayZ, field, note }: { x: number; z: number; wayX: number; wayZ: number; field?: WalkField; note: (step: Step) => void }) {
    const { step, side, weather } = this
    step.yaw = Math.atan2(wayX, wayZ) + outwards * side
    // the left of (sin, cos) is (cos, -sin)
    step.x = x + wayZ * gait.aside * side
    step.z = z - wayX * gait.aside * side
    step.side = side
    step.wet = this.soles.step(0, field?.isWet(x, z) ?? false)
    const lies = this.snow.heightAt({ x: step.x, z: step.z, from: { x, z } })
    step.depth = findStepDepth({ sunk: Math.min(lies * sinks.share, sinks.most), weather })
    step.drag = findDrag({ depth: step.depth, length: gait.shoe })
    note(step)
  }
}
