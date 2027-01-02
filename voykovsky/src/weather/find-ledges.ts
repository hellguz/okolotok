import { InstancedMesh, Matrix4, Mesh, Vector3, type BufferAttribute, type InterleavedBufferAttribute } from 'three/webgpu'
import type { TownMesh } from '../culling/town-mesh'
import { topSize } from './find-narrow-tops'
import { isNarrowTop } from './is-narrow-top'

/** Four corners of a flat top, counter-clockwise from above */
export type Ledge = [Vector3, Vector3, Vector3, Vector3]


/** A square around a place, reach metres to every side */
export interface Around { x: number; z: number; reach: number }

/** Finds sills, rails, benches and other narrow tops in a part of the triangles of a mesh; seen remembers the corners of shared geometry that were read before. With around, tops elsewhere are left for another time */
export function findLedges({ mesh, start: first, end, seen, around, found }: { mesh: Mesh; start: number; end: number; seen: Map<unknown, Uint8Array>; around?: Around; found: (ledge: Ledge) => void }) {
  const { index, attributes: { position } } = mesh.geometry
  if (!index || !position) return
  const read = seen.get(position) ?? new Uint8Array(position.count)
  seen.set(position, read)
  mesh.updateWorldMatrix(true, false)
  const places = findPlaces(mesh)
  for (let i = first; i < end && i + 5 < index.count; i += 3) {
    const start = index.getX(i)
    if (index.getX(i + 1) !== start + 1 || index.getX(i + 3) !== start || index.getX(i + 5) !== start + 3) continue
    i += 3
    if (read[start] || (around && !places.some((place) => isAround({ position, start, place, around })))) continue
    read[start] = 1
    for (const place of places) {
      const ledge = readLedge({ position, start, place })
      if (isLedge(ledge)) found(ledge)
    }
  }
}

/** The same for a town, whose shapes have found their tops when they were built: hands over those from start to end that were not read before */
export function readTops({ town, start, end, seen, around, found }: { town: TownMesh; start: number; end: number; seen: Map<unknown, Uint8Array>; around?: Around; found: (ledge: Ledge) => void }) {
  const { tops, matrixWorld: place } = town
  const count = tops.length / topSize
  const read = seen.get(tops) ?? new Uint8Array(count)
  seen.set(tops, read)
  const e = place.elements
  for (let i = start; i < end && i < count; i++) {
    const at = i * topSize
    // without making a vector, as nearly all tops are elsewhere
    const [x, y, z] = [tops[at], tops[at + 1], tops[at + 2]]
    if (read[i] || (around && !(Math.abs(e[0] * x + e[4] * y + e[8] * z + e[12] - around.x) < around.reach && Math.abs(e[2] * x + e[6] * y + e[10] * z + e[14] - around.z) < around.reach))) continue
    read[i] = 1
    const [a, b, c, d] = [0, 3, 6, 9].map((corner) => new Vector3().fromArray(tops, at + corner).applyMatrix4(place))
    found([a, b, c, d])
  }
}

function findPlaces(mesh: Mesh) {
  if (!(mesh instanceof InstancedMesh)) return [mesh.matrixWorld]
  return Array.from({ length: mesh.count }, (_, i) => {
    const place = new Matrix4()
    mesh.getMatrixAt(i, place)
    return place.premultiply(mesh.matrixWorld)
  })
}

/** Without making a vector, as nearly all corners are elsewhere */
function isAround({ position, start, place: { elements: e }, around }: { position: BufferAttribute | InterleavedBufferAttribute; start: number; place: Matrix4; around: Around }) {
  const [x, y, z] = [position.getX(start), position.getY(start), position.getZ(start)]
  return Math.abs(e[0] * x + e[4] * y + e[8] * z + e[12] - around.x) < around.reach && Math.abs(e[2] * x + e[6] * y + e[10] * z + e[14] - around.z) < around.reach
}

function readLedge({ position, start, place }: { position: BufferAttribute | InterleavedBufferAttribute; start: number; place: Matrix4 }): Ledge {
  const corner = (i: number) => new Vector3().fromBufferAttribute(position, start + i).applyMatrix4(place)
  return [corner(0), corner(1), corner(2), corner(3)]
}

function isLedge([a, b, c, d]: Ledge) {
  return isNarrowTop(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y, d.z)
}
