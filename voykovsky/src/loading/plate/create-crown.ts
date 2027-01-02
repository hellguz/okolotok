import { IcosahedronGeometry, Vector3 } from 'three'

const axes = ['x', 'y', 'z'] as const

/** A crown with a few lumps, one metre in radius */
export function createCrown() {
  const geometry = new IcosahedronGeometry(1, 1)
  const { position, normal } = geometry.attributes
  const point = new Vector3()
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).normalize()
    const lump = lumpAt(point)
    const [x, y, z] = axes.map((axis) => {
      const near = point.clone()
      near[axis] += 0.05
      return point[axis] - (lumpAt(near.normalize()) - lump) / 0.05
    })
    const { x: nx, y: ny, z: nz } = new Vector3(x, y, z).normalize()
    normal.setXYZ(i, nx, ny, nz)
    point.multiplyScalar(lump)
    position.setXYZ(i, point.x, point.y, point.z)
  }
  geometry.deleteAttribute('uv')
  return geometry
}

function lumpAt({ x, y, z }: Vector3) {
  return 0.93 + 0.1 * Math.sin(x * 4.1 + 1) * Math.sin(y * 3.7 + 2) + 0.09 * Math.sin(z * 4.7 + x * 2) - (y < 0 ? y * y * 0.12 : 0)
}
