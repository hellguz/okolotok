import { Vector3 } from 'three/webgpu'
import { Face } from '../../geometry/face'

/** Front of a landmark, with heights above its level 0 */
export class LandmarkFace extends Face {
  constructor({ from, to, base }: { from: Vector3; to: Vector3; base: number }) {
    super({ from: from.clone().setY(base), to: to.clone().setY(base) })
  }

  override point(u: number, y: number, d: number) {
    return super.point(u, y + this.origin.y, d)
  }
}
