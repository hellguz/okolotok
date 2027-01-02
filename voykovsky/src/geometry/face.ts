import { Vector3, type Color } from 'three/webgpu'
import type { MeshBuilder } from './mesh-builder'

/** One straight wall: u runs along it, y is world height and d runs outwards */
export class Face {
  readonly origin: Vector3
  readonly right: Vector3
  readonly out: Vector3
  readonly length: number

  /** known holds the numbers of a face that was worked out before, such as one that comes back from a worker without its kind; it then stands in for to */
  constructor({ from, to = from, known }: { from: Vector3; to?: Vector3; known?: { right: Vector3; out: Vector3; length: number } }) {
    this.origin = from
    if (known) {
      this.right = known.right
      this.out = known.out
      this.length = known.length
      return
    }
    this.right = new Vector3().subVectors(to, from).setY(0)
    this.length = this.right.length()
    this.right.normalize()
    this.out = new Vector3(-this.right.z, 0, this.right.x)
  }

  point(u: number, y: number, d: number) {
    const { origin, right, out } = this
    return new Vector3(origin.x + right.x * u + out.x * d, y, origin.z + right.z * u + out.z * d)
  }

  /** Flat panel facing outwards; rect holds u0, u1, y0, y1 */
  panel({ builder, rect: [u0, u1, y0, y1], d = 0, uv, colour }: { builder: MeshBuilder; rect: number[]; d?: number; uv: number[]; colour: Color }) {
    builder.quad(this.point(u0, y0, d), this.point(u1, y0, d), this.point(u1, y1, d), this.point(u0, y1, d), uv, colour)
  }

  /** Box standing on the wall; its hidden back is left out unless it can be seen */
  box({ builder, min, max, colour, hasBack = false }: { builder: MeshBuilder; min: number[]; max: number[]; colour: Color; hasBack?: boolean }) {
    builder.box({ origin: this.origin, right: this.right, out: this.out, min, max, colour, hasBack })
  }
}
