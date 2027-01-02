import { Vector3, type Color } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'

const up = new Vector3(0, 1, 0)

/** Pulls an open outline along a path. Its points are metres to the right of the path and up; what runs from left to right looks up, what climbs looks left */
export function sweepProfile({ builder, path, outline, colours }: { builder: MeshBuilder; path: Vector3[]; outline: [number, number][]; colours: Color[] }) {
  const rows = path.map((point, i) => {
    const side = sideAt({ path, i })
    return outline.map(([u, y]) => point.clone().addScaledVector(side, u).add(new Vector3(0, y, 0)))
  })
  let distance = 0
  for (let i = 1; i < path.length; i++) {
    const next = distance + path[i].distanceTo(path[i - 1])
    let across = 0
    for (let k = 1; k < outline.length; k++) {
      const wide = Math.hypot(outline[k][0] - outline[k - 1][0], outline[k][1] - outline[k - 1][1])
      builder.quad(rows[i - 1][k], rows[i][k], rows[i][k - 1], rows[i - 1][k - 1], [distance, across, next, across + wide], colours[(k - 1) % colours.length])
      across += wide
    }
    distance = next
  }
}

/** To the right of the path, longer at bends so that the outline keeps its width */
function sideAt({ path, i }: { path: Vector3[]; i: number }) {
  const after = new Vector3().subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.min(i, path.length - 2)]).setY(0).normalize()
  const before = new Vector3().subVectors(path[Math.max(i, 1)], path[Math.max(i - 1, 0)]).setY(0).normalize()
  const along = before.clone().add(after).normalize()
  return along.cross(up).divideScalar(Math.max(Math.abs(before.dot(after) + 1) / 2, 0.3) ** 0.5)
}
