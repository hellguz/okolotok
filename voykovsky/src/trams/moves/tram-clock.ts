/** Seconds that the hour of the panel must stand still before the trams follow it, so that they do not jump while a slider moves */
const steady = 0.5
/** Seconds that the clock may run ahead of the hour shown before it goes back unseen */
const mostAhead = 1800
const hourLength = 3600

/** Time of the trams in seconds of the day. The hour of the panel stands still, so this runs on from it */
export class TramClock {
  seconds: number
  /** Pictures of scripts want the trams to stand still */
  isRunning = true
  private hour: number
  private changing = 0

  constructor(hour: number) {
    this.hour = hour
    this.seconds = hour * hourLength
  }

  /** True when the time has jumped */
  update({ delta, hour, isSeen }: { delta: number; hour: number; isSeen: boolean }) {
    if (this.isRunning) this.seconds += delta
    if (hour !== this.hour) {
      this.hour = hour
      this.changing = steady
      // scripts do not wait
      if (this.isRunning) return false
    }
    if (this.changing > 0) {
      this.changing -= delta
      if (this.changing > 0 && this.isRunning) return false
      this.changing = 0
      return this.goBack()
    }
    return !isSeen && Math.abs(this.seconds - this.hour * hourLength) > mostAhead && this.isRunning && this.goBack()
  }

  private goBack() {
    this.seconds = this.hour * hourLength
    return true
  }
}
