import { Euler, MathUtils, Vector2, type PerspectiveCamera } from 'three/webgpu'

/** Sums stay small enough for exact numbers on the graphics chip; the jump comes after a dozen full turns */
const most = 65536

/** Pixels by which the middle of the picture moves when the head turns. Patterns that move along stay on what they lie on instead of sliding over it like dirt on a window */
export class FollowTurns {
  readonly pixels = new Vector2()
  private readonly sum = new Vector2()
  private readonly euler = new Euler(0, 0, 0, 'YXZ')
  private last = { pitch: 0, yaw: 0 }

  /** height is that of the screen in pixels */
  update({ camera, height }: { camera: PerspectiveCamera; height: number }) {
    const { x: pitch, y: yaw } = this.euler.setFromQuaternion(camera.quaternion)
    const perRadian = height / 2 / Math.tan((camera.fov / 2) * MathUtils.DEG2RAD)
    const turn = MathUtils.euclideanModulo(yaw - this.last.yaw + Math.PI, 2 * Math.PI) - Math.PI
    this.sum.x = (this.sum.x - turn * Math.cos(pitch) * perRadian) % most
    this.sum.y = (this.sum.y - (pitch - this.last.pitch) * perRadian) % most
    this.last = { pitch, yaw }
    // whole pixels keep square dots square
    return this.pixels.copy(this.sum).round()
  }
}
