import { Box3, Group, InstancedMesh, Matrix4, type BufferGeometry, type Color, type Material } from 'three/webgpu'
import { config } from '../config'
import type { Box } from './sort-into-cells'
import type { Sight } from './sight'

export interface Crown { matrix: Matrix4; colour: Color }

/** Slices of the surroundings, like those of a cake around the middle of the map, and the metres that split each into a near and a far piece */
const slices = 24
const splitAt = 900

/** The simple tree crowns around the town in pieces, of which only those are drawn that can be seen. Call update(sight) every frame before drawing */
export class CrownRing extends Group {
  private pieces: { mesh: InstancedMesh; box: Box }[] = []
  private readonly look: { geometry: BufferGeometry; material: Material; renderOrder: number }

  constructor({ crowns, ...look }: { crowns: Crown[]; geometry: BufferGeometry; material: Material; renderOrder: number }) {
    super()
    look.geometry.computeBoundingBox()
    this.look = look
    this.show(crowns)
  }

  /** True while there is nothing to draw */
  get isEmpty() {
    return this.pieces.length === 0
  }

  /** Shows these crowns in place of the ones before */
  show(crowns: Crown[]) {
    const { geometry, material, renderOrder } = this.look
    for (const { mesh } of this.pieces) {
      this.remove(mesh)
      for (const one of [mesh, mesh.instanceMatrix, mesh.instanceColor]) one?.dispose()
    }
    const sorted = new Map<number, Crown[]>()
    for (const crown of crowns) {
      const key = findPiece(crown)
      const piece = sorted.get(key)
      if (piece) piece.push(crown)
      else sorted.set(key, [crown])
    }
    this.pieces = [...sorted.values()].map((some) => createPiece({ crowns: some, geometry, material }))
    for (const { mesh } of this.pieces) {
      mesh.renderOrder = renderOrder
      this.add(mesh)
    }
  }

  update(sight: Sight) {
    for (const { mesh, box } of this.pieces) mesh.visible = sight.framesCell(box) && !sight.hidesCell(box)
  }
}

function findPiece({ matrix: { elements } }: Crown) {
  if (!config.culling.slicesCrowns) return 0
  const [x, z] = [elements[12], elements[14]]
  return Math.floor((Math.atan2(z, x) / Math.PI + 1) * (slices / 2)) * 2 + Number(Math.hypot(x, z) > splitAt)
}

function createPiece({ crowns, geometry, material }: { crowns: Crown[]; geometry: BufferGeometry; material: Material }) {
  const mesh = new InstancedMesh(geometry, material, crowns.length)
  const whole = new Box3()
  crowns.forEach(({ matrix, colour }, i) => {
    mesh.setMatrixAt(i, matrix)
    mesh.setColorAt(i, colour)
    if (geometry.boundingBox) whole.union(geometry.boundingBox.clone().applyMatrix4(matrix))
  })
  mesh.computeBoundingSphere()
  // the sight decides
  mesh.frustumCulled = false
  const { min, max } = whole
  return { mesh, box: { west: min.x, east: max.x, bottom: min.y, top: max.y, north: min.z, south: max.z } }
}
