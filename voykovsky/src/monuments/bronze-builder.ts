import { BufferAttribute, type Vector3 } from 'three/webgpu'
import type { Triangles } from '../culling/town-mesh'
import type { BronzePart, PoetsModel } from './poets-model'
import { poetsPedestal } from './poets-pedestal'

/** Metres from the foot of the bronze plinth, which is let into the stone, to its upper edge */
const plinth = 0.17

/** Where one part goes: its size and its place above the foot and out of the front */
interface Placing { part: BronzePart; scale: number; y: number; out: number }

/** The bronze of all monuments of one kind at their places in the world */
export class BronzeBuilder implements Triangles {
  private readonly positions: number[] = []
  private readonly normals: number[] = []
  private readonly uvs: number[] = []
  private readonly near: number[] = []
  private readonly far: number[] = []
  private readonly model: PoetsModel

  constructor(model: PoetsModel) {
    this.model = model
  }

  get isEmpty() {
    return this.positions.length === 0
  }

  /** Puts the bronze on its pedestal, whose foot is given */
  add({ foot, angle }: { foot: Vector3; angle: number }) {
    const { near, far, letters } = this.model
    const statue = { scale: 1, y: poetsPedestal.top + plinth, out: 0 }
    const inscription: Placing = { part: letters, scale: poetsPedestal.lettersScale, y: poetsPedestal.letters, out: poetsPedestal.face }
    this.addPart({ placing: { part: near, ...statue }, foot, angle, lists: [this.near] })
    this.addPart({ placing: { part: far, ...statue }, foot, angle, lists: [this.far] })
    this.addPart({ placing: inscription, foot, angle, lists: [this.near, this.far] })
  }

  collect() {
    const attributes = {
      position: new BufferAttribute(new Float32Array(this.positions), 3), normal: new BufferAttribute(new Float32Array(this.normals), 3),
      uv: new BufferAttribute(new Float32Array(this.uvs), 2), color: new BufferAttribute(new Float32Array(this.positions.length).fill(1), 3),
    }
    return { attributes, near: Uint32Array.from(this.near), far: Uint32Array.from(this.far) }
  }

  private addPart({ placing: { part, scale, y, out }, foot, angle, lists }: { placing: Placing; foot: Vector3; angle: number; lists: number[][] }) {
    const [s, c] = [Math.sin(angle), Math.cos(angle)]
    const { positions, normals, uv, indices } = part
    const first = this.positions.length / 3
    for (let i = 0; i < positions.length; i += 3) {
      const [u, w] = [positions[i] * scale, positions[i + 2] * scale + out]
      this.positions.push(foot.x + u * c + w * s, foot.y + y + positions[i + 1] * scale, foot.z - u * s + w * c)
      this.normals.push(normals[i] * c + normals[i + 2] * s, normals[i + 1], normals[i + 2] * c - normals[i] * s)
    }
    for (const value of uv) this.uvs.push(value)
    for (const list of lists) for (const index of indices) list.push(index + first)
  }
}
