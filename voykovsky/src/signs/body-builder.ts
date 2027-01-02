import type { Color, Vector3 } from 'three/webgpu'
import { MeshBuilder } from '../geometry/mesh-builder'
import type { Plane } from './plane'

export const surfaces = { paint: 0, metal: 1, cloth: 2, smooth: 3 }
/** Paint of a part and its light at night from 0 to 1 */
export interface Coat { colour: Color; surface?: keyof typeof surfaces; glow?: number }

/** Solid parts of signs in the paint of create-sign-paint.ts */
export class BodyBuilder {
  private readonly mesh = new MeshBuilder()

  quad([a, b, c, d]: Vector3[], { colour, surface = 'paint', glow = 0 }: Coat) {
    this.mesh.quad(a, b, c, d, [glow, surfaces[surface], glow, surfaces[surface]], colour)
  }

  triangle([a, b, c]: Vector3[], { colour, surface = 'paint', glow = 0 }: Coat) {
    const [g, s] = [glow, surfaces[surface]]
    this.mesh.triangle(a, b, c, colour, [g, s, g, s, g, s])
  }

  /** Box between two corners x, y, d of a board; only its front gives light */
  box({ plane, min: [x0, y0, d0], max: [x1, y1, d1], coat, hasBack = true }: { plane: Plane; min: number[]; max: number[]; coat: Coat; hasBack?: boolean }) {
    const dark = { ...coat, glow: 0 }
    const [a, b, c, d] = plane.corners([x0, y0, x1, y1], d1)
    const [e, f, g, h] = plane.corners([x0, y0, x1, y1], d0)
    this.quad([a, b, c, d], coat)
    if (hasBack) this.quad([f, e, h, g], dark)
    this.quad([b, f, g, c], dark)
    this.quad([e, a, d, h], dark)
    this.quad([d, c, g, h], dark)
    this.quad([e, f, b, a], dark)
  }

  bar({ path, radius, coat: { colour, surface = 'metal' } }: { path: Vector3[]; radius: number; coat: Coat }) {
    const from = this.mesh.countVertices()
    this.mesh.tube({ path, radii: path.map(() => radius), sides: 6, colour })
    this.mesh.setUv({ from, u: 0, v: surfaces[surface] })
  }

  build() {
    return this.mesh.build()
  }

  buildCells(size: number) {
    return this.mesh.buildCells(size).cells
  }
}
