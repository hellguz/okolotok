import { Vector3 } from 'three/webgpu'

/** Upright board in the world: x to its right, y up and d out of its front, in metres from its middle */
export class Plane {
  readonly origin: Vector3
  readonly right: Vector3
  readonly up: Vector3
  readonly out: Vector3

  constructor({ origin, right, up = new Vector3(0, 1, 0) }: { origin: Vector3; right: Vector3; up?: Vector3 }) {
    this.origin = origin
    this.right = right
    this.up = up
    this.out = new Vector3().crossVectors(right, up).normalize()
  }

  point(x: number, y: number, d: number) {
    return this.origin.clone().addScaledVector(this.right, x).addScaledVector(this.up, y).addScaledVector(this.out, d)
  }

  corners([x0, y0, x1, y1]: number[], d: number): [Vector3, Vector3, Vector3, Vector3] {
    return [this.point(x0, y0, d), this.point(x1, y0, d), this.point(x1, y1, d), this.point(x0, y1, d)]
  }

  /** The same place turned about its upright axis by degrees, moved first by x, y and d */
  turned({ degrees, x = 0, y = 0, d = 0 }: { degrees: number; x?: number; y?: number; d?: number }) {
    const angle = (degrees * Math.PI) / 180
    return new Plane({ origin: this.point(x, y, d), right: this.right.clone().applyAxisAngle(this.up, angle), up: this.up })
  }
}
