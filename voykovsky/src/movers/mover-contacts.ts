import { BufferAttribute, BufferGeometry, DynamicDrawUsage, type Frustum, InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3 } from 'three/webgpu'
import { config } from '../config'
import { carShadeSize } from '../materials/car-shade-size'
import { createCarShadeMaterial } from '../materials/create-car-shade-material'
import type { MovingThing } from './moving-thing'

/** Metres between the ground and a patch, as below parked cars */
const lift = 0.015

/** Daylight missing below movers, one soft dark patch for each of their bodies, all in one draw */
export class MoverContacts {
  readonly mesh = createPatches()
  private matrix = new Matrix4()
  private size = new Vector3()

  /** Lays the patches below the nearest movers in view */
  show({ things, frustum }: { things: MovingThing[]; frustum: Frustum }) {
    const { mesh, matrix, size } = this
    const { reach } = carShadeSize()
    const extents = mesh.geometry.getAttribute('extent')
    let count = 0
    for (const { sphere, parts } of things) {
      if (!frustum.intersectsSphere(sphere)) continue
      for (const { follows, from, to, width } of parts.bodies) {
        if (count === config.movers.contacts) break
        const [halfLength, halfWidth] = [(to - from) / 2, width / 2]
        extents.setXY(count, halfLength, halfWidth)
        matrix.makeTranslation((from + to) / 2, lift, 0).premultiply(follows.matrixWorld).scale(size.set(halfLength + reach, 1, halfWidth + reach))
        mesh.setMatrixAt(count, matrix)
        count++
      }
    }
    mesh.visible = count > 0
    if (count === 0) return
    mesh.count = count
    mesh.instanceMatrix.needsUpdate = true
    extents.needsUpdate = true
  }
}

function createPatches() {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1]), 3))
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  geometry.setAttribute('extent', new InstancedBufferAttribute(new Float32Array(config.movers.contacts * 2), 2).setUsage(DynamicDrawUsage))
  const mesh = new InstancedMesh(geometry, createCarShadeMaterial(), config.movers.contacts)
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)
  mesh.name = 'mover contacts'
  mesh.frustumCulled = false
  mesh.visible = false
  return mesh
}
