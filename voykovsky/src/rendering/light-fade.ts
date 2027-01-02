import { Vector3 } from 'three/webgpu'
import { uniform } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'

/** From this change on the collected picture is dropped, as it shows another hour */
const jump = 0.5
/** How far the picture may lag behind a slider that is being dragged, in the same measure */
const lag = 0.05
/** Frames after which a picture counts as fully collected */
const most = 40

/** Lets the picture collected over many frames keep up with the light: it is dropped after a jump and starts to collect again, and gives way to newer frames during a drag */
class LightFade {
  /** Weight that the newest frame gets at least, 0 while the light is steady */
  readonly weight = uniform(0)
  /** Brings the collected picture, which holds light and not brightness, to the new exposure, so that it looks as it did when it was shown */
  readonly gain = uniform(1)
  /** Whether this very frame has to start without the collected picture */
  hasJumped = false
  /** Frames that the collected picture still stands for */
  private collected = most
  private sunBefore = new Vector3()
  private before: number[] = []

  /** Call when the environment has changed; gain is the exposure before against the one after */
  start({ gain, environment }: { gain: number; environment: Environment }) {
    const { stops, turn } = config.change
    const { sunDirection, uniforms: { daylight, lamps, litWindows, signs, leaves, straw, damp, litter, wetness, snowCover } } = environment
    const now = [daylight, lamps, litWindows, signs, leaves, straw, damp, litter, wetness, snowCover].map(({ value }) => value)
    const turned = this.sunBefore.angleTo(sunDirection) * daylight.value
    const change = Math.abs(Math.log2(gain)) / stops + turned / turn + Math.max(...now.map((value, i) => Math.abs(value - (this.before[i] ?? value))))
    this.sunBefore.copy(sunDirection)
    this.before = now
    this.hasJumped = change >= jump
    this.gain.value = this.hasJumped ? 1 : gain
    this.collected = this.hasJumped ? 0 : Math.min(this.collected, lag / Math.max(change, 1e-6))
    this.weigh()
  }

  /** Call every frame before start() */
  update() {
    this.gain.value = 1
    this.hasJumped = false
    this.collected = Math.min(this.collected + 1, most)
    this.weigh()
  }

  /** The mean of all frames since the change */
  private weigh() {
    this.weight.value = this.collected < most ? 1 / (this.collected + 1) : 0
  }
}

export const lightFade = new LightFade()
