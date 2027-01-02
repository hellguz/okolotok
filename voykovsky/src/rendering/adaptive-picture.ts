import { GPUTimer, type WebGPURenderer } from 'three/webgpu'
import { config } from '../config'
import type { ScaledPipeline } from './scaled-pipeline'

/** Shares of the shown width and height that may be drawn */
const scales = [1, 0.85, 0.72, 0.6, 0.5]
/** Time in seconds without a change after a change, before a sharper try, and the longest wait after tries that failed */
const [settling, firstPatience, mostPatience] = [2, 5, 80]
/** A sharper picture must be expected to leave this share of the time unused */
const spare = 0.15
/** Screens show frames a little late now and then, so frame times count as late only above this multiple */
const lateFrom = 1.25

/** Keeps the graphics chip within its time per frame: draws fewer pixels when it is late and more once there is room again */
export class AdaptivePicture {
  isOn = false
  /** False draws without timing the graphics chip, whose time is then unknown; the speed test does that to find what the timing itself costs */
  isTimed = true
  private pipeline: ScaledPipeline
  private timer: GPUTimer
  private gpuTimes: number[] = []
  private frameTimes: number[] = []
  private lastFrame = 0
  private quietSeconds = 0
  private roomSeconds = 0
  private patience = firstPatience
  private isTrying = false

  constructor({ renderer, pipeline }: { renderer: WebGPURenderer; pipeline: ScaledPipeline }) {
    this.pipeline = pipeline
    this.timer = new GPUTimer(renderer)
  }

  /** Median time of the last second in milliseconds: of the graphics chip, or between frames where the chip cannot be timed */
  get time() {
    return findMedian(this.gpuTimes.length > 0 ? this.gpuTimes : this.frameTimes)
  }

  /** Draws one frame and times it */
  measure(draw: () => void) {
    const now = performance.now()
    this.frameTimes.push(now - this.lastFrame)
    this.lastFrame = now
    if (!this.isTimed) return draw()
    this.timer.begin()
    draw()
    void this.keepTime(this.timer.end())
  }

  /** Call once per second */
  update() {
    const { time, isTimed } = { time: this.time, isTimed: this.gpuTimes.length > 0 }
    this.gpuTimes = []
    this.frameTimes = []
    this.quietSeconds++
    if (!this.isOn || !config.picture.hasUpscaling || time === 0 || this.quietSeconds < settling) return
    const { frameBudget } = config.picture
    const at = findNearest(this.pipeline.scale)
    if (time > frameBudget * (isTimed ? 1 : lateFrom)) return this.soften(at)
    if (this.isTrying && this.quietSeconds > firstPatience) {
      this.isTrying = false
      this.patience = firstPatience
    }
    // without a timer only a try shows whether there is room
    const next = scales[at - 1]
    const expected = isTimed ? time * (next / scales[at]) ** 2 : 0
    this.roomSeconds = expected < frameBudget * (1 - spare) ? this.roomSeconds + 1 : 0
    if (at === 0 || this.roomSeconds < this.patience) return
    this.isTrying = true
    this.change(next)
  }

  private soften(at: number) {
    this.roomSeconds = 0
    if (this.isTrying) this.patience = Math.min(this.patience * 2, mostPatience)
    this.isTrying = false
    if (at < scales.length - 1) this.change(scales[at + 1])
  }

  private change(scale: number) {
    this.quietSeconds = 0
    this.roomSeconds = 0
    this.pipeline.setScale(scale)
  }

  private async keepTime(measurement: ReturnType<GPUTimer['end']>) {
    const result = await measurement
    if (result) this.gpuTimes.push(result.delta)
  }
}

function findNearest(scale: number) {
  const distances = scales.map((step) => Math.abs(step - scale))
  return distances.indexOf(Math.min(...distances))
}

function findMedian(values: number[]) {
  return values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0
}
