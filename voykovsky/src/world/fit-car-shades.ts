import { InstancedMesh, type Object3D } from 'three/webgpu'
import { carShadeSize } from '../materials/car-shade-size'
import { carShades } from './create-parked-cars'

/** Lays the dark patches below the parked cars out again after config.picture.hasOcclusion has changed, which gives them another reach */
export function fitCarShades(cars: Object3D) {
  const mesh = cars.getObjectByName(carShades)
  if (!(mesh instanceof InstancedMesh)) return
  const { reach } = carShadeSize()
  const before: number = mesh.userData.reach
  if (before === reach) return
  const extents = mesh.geometry.getAttribute('extent')
  const { array } = mesh.instanceMatrix
  for (let i = 0; i < mesh.count; i++) {
    const [along, across] = [(extents.getX(i) + reach) / (extents.getX(i) + before), (extents.getY(i) + reach) / (extents.getY(i) + before)]
    for (let k = 0; k < 3; k++) {
      array[i * 16 + k] *= along
      array[i * 16 + 8 + k] *= across
    }
  }
  mesh.instanceMatrix.needsUpdate = true
  mesh.userData.reach = reach
}
