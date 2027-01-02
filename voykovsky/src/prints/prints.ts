import { MathUtils, type PerspectiveCamera, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { FootSnow } from '../crowd/foot-ground'
import type { PeopleLayer } from '../crowd/people-layer'
import type { Environment } from '../environment/environment'
import type { Weather } from '../weather/weather'
import type { Area } from '../world/area'
import { GroundChanges } from './ground-changes'
import { PrintPicture } from './print-picture'
import { PrintStore } from './print-store'
import type { Step } from './step'
import { VisitorSteps } from './visitor-steps'
import { WalkerSteps } from './walker-steps'

/** Metres that the middle of the picture lies ahead of the visitor, and how far it may be from there before it moves */
const [lead, slack] = [0.33, 0.26]
/** Seconds between two drawings of all prints while the weather changes them, and while wet ones dry */
const rests = { weather: 0.25, drying: 2 }
/** Seconds after the last wet print in which some may still be drying */
const wetFor = 80

export interface PrintsOptions { renderer: WebGPURenderer; environment: Environment; area: Area; weather: Weather; snow: FootSnow }

/** Prints of everybody who walks, the visitor too. Call update() once per picture after the people and the snow. Only new steps are drawn; all of them again when the visitor has gone some metres or the weather has changed them */
export class Prints {
  readonly store = new PrintStore(config.prints.most)
  private map: Environment['cover']['prints']
  private weather: Weather
  private visitor: VisitorSteps
  private walkers: WalkerSteps | undefined = undefined
  private changes: GroundChanges
  private picture: PrintPicture | undefined = undefined
  private options: PrintsOptions
  private fresh = 0
  private isStale = true
  private rest = 0
  private wetUntil = 0
  private note = (step: Step) => this.add(step)

  constructor(options: PrintsOptions) {
    this.options = options
    this.map = options.environment.cover.prints
    this.weather = options.weather
    this.changes = new GroundChanges(options.weather)
    this.visitor = new VisitorSteps(options)
  }

  update({ seconds, camera, isOnFoot, people }: { seconds: number; camera: PerspectiveCamera; isOnFoot: boolean; people: PeopleLayer | undefined }) {
    const { changes, map, weather: { state } } = this
    changes.update(seconds)
    if (changes.isBare) this.store.clear()
    this.isStale ||= changes.isBare
    this.follow(camera)
    this.fresh = 0
    this.visitor.update({ position: camera.position, isOnFoot, seconds, field: people?.field, note: this.note })
    if (people && !this.walkers) this.walkers = new WalkerSteps({ layer: people, weather: this.weather })
    if (people?.isOn) this.walkers?.update({ x: camera.position.x, z: camera.position.z, note: this.note })
    map.marks.value = MathUtils.smoothstep(state.temperature, -1, 1) * (1 - MathUtils.smoothstep(state.wetness, 0.4, 0.7))
    map.earth.value = state.mud
    this.rest -= seconds
    if (this.rest <= 0 && !this.store.isEmpty) this.age()
    this.draw()
  }

  private add(step: Step) {
    if (step.depth === 0 && step.wet < 0.05) return
    // wet soles leave no hollow where there is no snow
    if (step.wet > 0.05 && this.weather.state.snow < 0.002) step.depth = 0
    const { past } = this.changes
    if (step.depth === 0) this.wetUntil = past.seconds + wetFor
    const slot = this.store.add(step, past)
    const { middle, reach } = this.map
    if (Math.abs(step.x - middle.value.x) > reach || Math.abs(step.z - middle.value.y) > reach) return
    const { places, looks } = this.preparePicture()
    if (this.fresh >= config.prints.drawn) return
    if (this.store.write({ slot, past, places, looks, at: this.fresh })) this.fresh++
  }

  private age() {
    const isDrying = this.changes.past.seconds < this.wetUntil
    this.rest = isDrying ? rests.drying : rests.weather
    if (this.changes.takeChange() || isDrying) this.isStale = true
  }

  /** Moves the picture along by whole pixels, so that prints keep their shape */
  private follow({ position, matrixWorld: { elements } }: PerspectiveCamera) {
    const { middle, reach } = this.map
    const flat = Math.max(Math.hypot(elements[8], elements[10]), 1e-3)
    const [x, z] = [position.x - (elements[8] / flat) * reach * lead, position.z - (elements[10] / flat) * reach * lead]
    if (Math.max(Math.abs(x - middle.value.x), Math.abs(z - middle.value.y)) < reach * slack) return
    const pixel = (reach * 2) / config.prints.pixels
    middle.value.set(Math.round(x / pixel) * pixel, Math.round(z / pixel) * pixel)
    this.isStale = true
  }

  private draw() {
    if (this.isStale && (!this.store.isEmpty || this.map.isUsed.value > 0)) {
      const { places, looks } = this.preparePicture()
      const { middle, reach } = this.map
      const count = this.store.collect({ window: { x: middle.value.x, z: middle.value.y, reach: reach + 0.5 }, past: this.changes.past, places, looks, most: config.prints.drawn })
      this.picture?.draw({ count, isFresh: true })
      this.map.isUsed.value = count > 0 ? 1 : 0
    } else if (this.fresh > 0) {
      this.picture?.draw({ count: this.fresh, isFresh: false })
      this.map.isUsed.value = 1
    }
    this.isStale = false
  }

  private preparePicture() {
    this.picture ??= new PrintPicture({ renderer: this.options.renderer, map: this.map })
    return this.picture
  }
}
