import type { Mesh, Sphere } from 'three/webgpu'
import type { MoverBody } from './mover'

/** What the shadow maps need to know of a mover, or of many people that are drawn as one */
export interface ShadowThing {
  readonly parts: { readonly bodies: MoverBody[] }
  readonly casters: { mesh: Mesh }[]
  /** Around all of its bodies */
  readonly sphere: Sphere
  readonly tallest: number
  /** False until the graphics chip knows its casters, so that nothing waits for them */
  isReady: boolean
  /** Puts the casters where the thing is now */
  placeCasters(): void
}
