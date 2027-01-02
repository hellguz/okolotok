import { Mesh, type BufferGeometry, type Material } from 'three/webgpu'

/** A mesh that draws several parts of its index in one go: three.js looks at it once and rendering/draw-ranges.ts gives the chip one draw command per part. Ten meshes for ten parts cost a phone ten times the work on the page, which is more than the drawing itself */
export class RangedMesh extends Mesh<BufferGeometry, Material> {
  /** First index and number of indices of every part, one after the other */
  ranges = new Uint32Array(32)
  /** Parts that are drawn */
  used = 0

  /** Two plain numbers, as this is called for every part in every frame of walking */
  addRange(start: number, count: number) {
    if (this.used * 2 === this.ranges.length) {
      const longer = new Uint32Array(this.ranges.length * 2)
      longer.set(this.ranges)
      this.ranges = longer
    }
    this.ranges[this.used * 2] = start
    this.ranges[this.used * 2 + 1] = count
    this.used++
  }
}
