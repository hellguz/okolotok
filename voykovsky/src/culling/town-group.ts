import { Group, type Object3D } from 'three/webgpu'
import type { Sight } from './sight'

/** Something that shows only its visible parts */
interface Layer extends Object3D { update(sight: Sight): void }

/** Holds things that show only what can be seen. Call update(sight) every frame before drawing */
export class TownGroup extends Group {
  private readonly layerMeshes: Layer[] = []

  addLayer(mesh: Layer) {
    this.layerMeshes.push(mesh)
    this.add(mesh)
  }

  update(sight: Sight) {
    for (const mesh of this.layerMeshes) mesh.update(sight)
  }
}
