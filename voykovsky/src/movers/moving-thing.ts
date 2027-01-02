import { type Mesh, Sphere, Vector3 } from 'three/webgpu'
import { createCaster } from './create-caster'
import type { Mover, MoverParts } from './mover'

/** Metres that a body may be larger than its box: mirrors, wipers, a coat */
export const boxSlack = 0.4

/** One registered mover and where it is in this picture */
export class MovingThing implements Mover {
  readonly parts: MoverParts
  readonly casters: { mesh: Mesh; source: Mesh }[]
  /** Around all of its bodies */
  readonly sphere = new Sphere()
  readonly tallest: number
  headlamps = 1
  isBraking = false
  /** False until the graphics chip knows its casters, so that nothing waits for them */
  isReady = false
  private leave: (thing: MovingThing) => void
  private corner = new Vector3()

  constructor({ parts, leave }: { parts: MoverParts; leave: (thing: MovingThing) => void }) {
    if (parts.bodies.length === 0) throw new Error('A mover needs at least one body')
    this.parts = parts
    this.leave = leave
    this.tallest = Math.max(...parts.bodies.map(({ height }) => height))
    this.casters = parts.casters.map((source) => ({ mesh: createCaster(source), source }))
  }

  /** Reads the place of everything once per picture, before anything is drawn */
  follow() {
    this.parts.object.updateWorldMatrix(true, true)
    const { sphere, corner } = this
    sphere.makeEmpty()
    for (const { follows, from, to, width, height } of this.parts.bodies) {
      for (const x of [from - boxSlack, to + boxSlack]) {
        for (const side of [-1, 1]) for (const y of [0, height]) sphere.expandByPoint(corner.set(x, y, side * (width / 2 + boxSlack)).applyMatrix4(follows.matrixWorld))
      }
    }
  }

  /** Puts the casters where their originals are, in the version of the shape that these show now */
  placeCasters() {
    for (const { mesh, source } of this.casters) {
      mesh.geometry = source.geometry
      mesh.matrix.copy(source.matrixWorld)
      mesh.matrixWorldNeedsUpdate = true
    }
  }

  remove() {
    this.leave(this)
  }
}
