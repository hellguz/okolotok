import { describeStep } from './describe-step'
import type { FromWorker, ScreenSize, ToWorker } from './messages'
import { PlateScene } from './plate/plate-scene'
import { StepClock } from './step-clock'
import type { TownCounts, TownData } from './town-data'
import { Turntable } from './turntable'
import { Words } from './words'

type Opening = Extract<ToWorker, { kind: 'open' }>

/** Milliseconds between two pictures of the plate, a little less than two frames of the screen; under the finger every frame counts */
const calmFrame = 30
/** The width of the ground pictures on small screens, for less memory */
const smallPicture = 1024

/** The loading screen beside the page: it goes on while the page builds the area and cannot answer */
class LoadingShow {
  private words: Words
  private clock: StepClock
  private table: Turntable
  private plate: PlateScene | undefined
  private canvas: OffscreenCanvas | undefined
  private size: ScreenSize
  private isSmall: boolean
  private isStill: boolean
  private counts: TownCounts | undefined
  private files = { arrived: 0, asked: 0 }
  private detail = ''
  private drawnAt = 0
  private stillState = ''
  private frames = 0
  private longestGap = 0
  private longestAt = 0

  constructor({ plate, words, size, seconds, at, isSmall, isStill }: Opening) {
    this.canvas = plate
    this.size = size
    this.isSmall = isSmall
    this.isStill = isStill
    this.words = new Words({ canvas: words, size })
    this.clock = new StepClock({ seconds, at, isStill })
    this.table = new Turntable({ isStill })
    plate?.addEventListener('webglcontextlost', () => { this.plate = undefined })
    this.paintWords()
    tell({ kind: 'painted' })
    requestAnimationFrame(() => this.draw())
  }

  take(message: ToWorker) {
    if (message.kind === 'data') void this.buildPlate(message)
    if (message.kind === 'size') this.resize(message.size)
    if (message.kind === 'files') this.countFiles(message)
    if (message.kind === 'detail') this.detail = message.text
    if (message.kind === 'drag') this.table.drag(message)
    if (message.kind === 'drop') this.table.drop(message.at)
    if (message.kind === 'finish') this.clock.finish()
    if (message.kind === 'close') this.close()
    if (message.kind !== 'step') return
    this.detail = ''
    this.clock.begin(message)
  }

  private draw() {
    requestAnimationFrame(() => this.draw())
    const now = performance.now()
    const gap = now - this.drawnAt
    if (gap < calmFrame && !this.table.isHeld) return
    if (this.drawnAt > 0 && gap > this.longestGap) [this.longestGap, this.longestAt] = [gap, performance.timeOrigin + this.drawnAt]
    this.drawnAt = now
    this.frames++
    // after a long pause everything goes on softly instead of jumping
    const passed = Math.min(gap / 1000, 0.1)
    this.clock.update({ at: performance.timeOrigin + now, passed })
    const isTurned = this.table.update(passed)
    this.paintWords()
    if (this.plate && this.needsPicture(isTurned)) this.plate.draw({ at: this.clock.shown, total: this.clock.total, angle: this.table.angle, passed })
  }

  /** A plate that stands still is only drawn when something is new */
  private needsPicture(isTurned: boolean) {
    if (!this.isStill || isTurned) return true
    const state = `${this.clock.shown} ${this.size.width} ${this.size.height}`
    if (state === this.stillState) return false
    this.stillState = state
    return true
  }

  private paintWords() {
    const { step, share, total } = this.clock
    this.words.paint({ fact: describeStep({ step, share, isStill: this.isStill, counts: this.counts, files: this.files, detail: this.detail }), total })
  }

  private countFiles({ arrived, asked }: { arrived: number; asked: number }) {
    this.files = { arrived, asked }
    this.clock.countFiles(this.files)
  }

  private resize(size: ScreenSize) {
    this.size = size
    this.words.resize(size)
    this.plate?.resize(size)
  }

  /** Without a plate the words go on alone */
  private async buildPlate({ town, ground, white }: Extract<ToWorker, { kind: 'data' }>) {
    try {
      const data: TownData = JSON.parse(await town.text())
      this.counts = data.counts
      if (!this.canvas) return
      const options: ImageBitmapOptions = this.isSmall ? { resizeWidth: smallPicture, resizeHeight: Math.round(smallPicture * data.halfZ / data.halfX), resizeQuality: 'high' } : {}
      const [real, pale] = await Promise.all([ground, white].map((picture) => createImageBitmap(picture, options)))
      this.plate = new PlateScene({ canvas: this.canvas, data, ground: real, white: pale, size: this.size, isSmall: this.isSmall, isStill: this.isStill })
    } catch {
      this.plate = undefined
    }
  }

  private close() {
    this.plate?.dispose()
    this.plate = undefined
    tell({ kind: 'report', frames: this.frames, longestGap: Math.round(this.longestGap), longestAt: Math.round(this.longestAt) })
    self.close()
  }
}

let show: LoadingShow | undefined
self.addEventListener('message', ({ data }: MessageEvent<ToWorker>) => {
  if (data.kind === 'open') show = new LoadingShow(data)
  else show?.take(data)
})

function tell(message: FromWorker) {
  self.postMessage(message)
}
