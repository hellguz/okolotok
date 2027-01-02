import { type Mesh, Object3D, Sphere, Vector3 } from 'three/webgpu'
import { config } from '../config'
import type { MoverBody } from './mover'
import type { ShadowThing } from './shadow-thing'

/** Metres that arms, bags and a long step reach out from the middle of a person */
const reach = 0.65
/** Metres above the head */
const headroom = 0.1

/** One of the people of a group: what holds light off, by the place of the feet */
interface Member { x: number; y: number; z: number; height: number }

/** Many people who are drawn at once and share their casters. Whoever draws them calls clear() and add() in every picture, the nearest first; the list of the casters has to name just these */
export class MoverGroup implements ShadowThing {
  readonly parts: { bodies: MoverBody[] } = { bodies: [] }
  readonly casters: { mesh: Mesh }[]
  readonly sphere = new Sphere()
  tallest = 0
  isReady = false
  /** Hidden groups have neither shadow nor shade */
  readonly object: Object3D
  readonly members: Member[] = Array.from({ length: config.movers.mostPeople }, () => ({ x: 0, y: 0, z: 0, height: 0 }))
  private boxes: MoverBody[] = this.members.map(() => ({ follows: new Object3D(), from: -reach, to: reach, width: reach * 2, height: 0 }))
  private corner = new Vector3()

  constructor({ object, casters }: { object: Object3D; casters: Mesh[] }) {
    this.object = object
    this.casters = casters.map((mesh) => ({ mesh }))
  }

  get count() {
    return this.object.visible ? this.parts.bodies.length : 0
  }

  clear() {
    this.parts.bodies.length = 0
    this.tallest = 0
    this.sphere.makeEmpty()
  }

  add({ x, y, z, height }: Member) {
    const { bodies } = this.parts
    const at = bodies.length
    if (at === this.members.length) return
    Object.assign(this.members[at], { x, y, z, height })
    const box = this.boxes[at]
    box.height = height + headroom
    box.follows.matrixWorld.makeTranslation(x, y, z)
    bodies.push(box)
    this.tallest = Math.max(this.tallest, box.height)
    this.sphere.expandByPoint(this.corner.set(x - reach, y, z - reach)).expandByPoint(this.corner.set(x + reach, y + box.height, z + reach))
  }

  /** The bones have put them there already */
  placeCasters() {}
}
