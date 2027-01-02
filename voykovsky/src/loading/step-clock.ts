import { creep } from './creep'
import { loadingSteps } from './loading-steps'

/** Share of the way to the target covered in a second, as a rate, and the seconds for what is left at the end */
const [chase, rush] = [6, 0.35]

/** Where the start stands, as a number of steps: 2.4 is in the third step. It never goes back and never enters a step that has not begun */
export class StepClock {
  shown = 0
  private index = 0
  private startedAt: number
  private seconds: number[]
  private files = 0
  private isStill: boolean
  private isFinished = false

  constructor({ seconds, at, isStill }: { seconds: number[]; at: number; isStill: boolean }) {
    this.seconds = seconds
    this.startedAt = at
    this.isStill = isStill
  }

  begin({ index, at }: { index: number; at: number }) {
    if (index <= this.index) return
    this.index = index
    this.startedAt = at
  }

  countFiles({ arrived, asked }: { arrived: number; asked: number }) {
    this.files = asked > 0 ? arrived / asked : 0
  }

  finish() {
    this.isFinished = true
  }

  /** passed is in seconds */
  update({ at, passed }: { at: number; passed: number }) {
    const count = loadingSteps.length
    if (this.isFinished) this.shown = this.isStill ? count : Math.min(this.shown + passed / rush * count, count)
    else if (this.isStill) this.shown = this.index
    else this.shown = Math.max(this.shown, this.shown + (this.index + this.findShare(at) - this.shown) * (1 - Math.exp(-chase * passed)))
  }

  /** The step in the words, which does not wait for the plate */
  get step() {
    return this.index
  }

  /** How far the step of the words looks */
  get share() {
    return Math.min(Math.max(this.shown - this.index, 0), 1)
  }

  /** Share of the whole start by the seconds of the steps */
  get total() {
    const whole = this.seconds.reduce((sum, seconds) => sum + seconds, 0)
    return this.seconds.reduce((sum, seconds, i) => sum + seconds * Math.min(Math.max(this.shown - i, 0), 1), 0) / whole
  }

  private findShare(at: number) {
    const share = creep((at - this.startedAt) / 1000 / this.seconds[this.index])
    // files that are still on their way hold the first step back
    return this.index === 0 ? share * (0.35 + 0.65 * this.files) : share
  }
}
