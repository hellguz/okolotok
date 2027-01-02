/** Radians a second it turns by itself, radians for a drag across the whole screen, and how fast it follows and comes to rest */
const [ownSpeed, reach, follow, rest] = [0.1, 4.5, 18, 3.7]

/** The angle of the camera around the plate. It grows when the finger goes right, so the front of the plate follows the finger */
export class Turntable {
  angle = 0.7
  isHeld = false
  private wanted = 0
  private turned = 0
  private speed = 0
  private draggedAt = 0
  private isStill: boolean

  constructor({ isStill }: { isStill: boolean }) {
    this.isStill = isStill
  }

  /** share of the width of the screen */
  drag({ share, at }: { share: number; at: number }) {
    const seconds = Math.max((at - this.draggedAt) / 1000, 0.004)
    this.speed = seconds > 0.1 ? 0 : this.speed * 0.6 + share * reach / seconds * 0.4
    this.draggedAt = at
    this.wanted += share * reach
    this.isHeld = true
  }

  /** Rolls out, unless the finger has rested before it let go */
  drop(at: number) {
    this.isHeld = false
    if (at - this.draggedAt > 80 || this.isStill) this.speed = 0
  }

  update(passed: number) {
    if (!this.isHeld) {
      this.wanted += this.speed * passed
      this.speed *= Math.exp(-rest * passed)
    }
    const step = (this.wanted - this.turned) * (1 - Math.exp(-follow * passed))
    this.turned += step
    const own = this.isStill ? 0 : ownSpeed * passed
    this.angle += step + own
    return Math.abs(step) > 1e-4
  }
}
