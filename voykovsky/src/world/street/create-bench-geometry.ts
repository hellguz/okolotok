import { Color, Vector3 } from 'three/webgpu'
import { MeshBuilder } from '../../geometry/mesh-builder'

const right = new Vector3(1, 0, 0)
const out = new Vector3(0, 0, 1)
const origin = new Vector3()
const iron = new Color('#1d2022')
const wood = new Color('#a04a2c')
/** Height and depth of the slats of seat and back */
const slats = [[0.45, 0.24], [0.44, 0.12], [0.43, 0], [0.43, -0.12], [0.55, -0.22], [0.67, -0.25], [0.79, -0.28]]

/** Park bench of photo 176544896: reddish slats between black cast sides */
export function createBenchGeometry() {
  const builder = new MeshBuilder()
  for (const x of [-0.8, 0.8]) {
    for (const path of [[[0, 0.3], [0.22, 0.22], [0.42, 0.28], [0.62, 0.3], [0.66, 0.05], [0.62, -0.2]], [[0, -0.32], [0.25, -0.18], [0.42, -0.16], [0.86, -0.32]], [[0.41, 0.28], [0.4, -0.16]]]) {
      builder.tube({ path: path.map(([y, z]) => new Vector3(x, y, z)), radii: path.map(() => 0.026), sides: 6, colour: iron })
    }
  }
  for (const [y, z] of slats) {
    const isBack = z < -0.2
    builder.box({ origin, right, out, min: [-0.92, y - (isBack ? 0.045 : 0.016), z - (isBack ? 0.016 : 0.048)], max: [0.92, y + (isBack ? 0.045 : 0.016), z + (isBack ? 0.016 : 0.048)], colour: wood })
  }
  return builder.build()
}
