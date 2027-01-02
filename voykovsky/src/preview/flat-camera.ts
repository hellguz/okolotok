import { Matrix4, PerspectiveCamera } from 'three/webgpu'

/** Shows width times height metres without perspective, yet counts as a perspective camera: three would write and compile every shader again for an orthographic one */
export class FlatCamera extends PerspectiveCamera {
  private readonly flat: { width: number; height: number; depth: number }

  constructor(flat: { width: number; height: number; depth: number }) {
    super()
    this.flat = flat
    this.updateProjectionMatrix()
  }

  override updateProjectionMatrix() {
    // the constructor of three calls this before the size is known
    if (!this.flat) return super.updateProjectionMatrix()
    const { width, height, depth } = this.flat
    this.projectionMatrix = new Matrix4().makeOrthographic(-width / 2, width / 2, height / 2, -height / 2, 0.1, depth, this.coordinateSystem, this.reversedDepth)
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert()
  }
}
