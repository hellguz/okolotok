import { Vector3 } from 'three/webgpu'
import type { PaintName } from '../trams/tram-paints'
import type { Place, TramParts } from '../trams/tram-parts'

/** Smooth skin over rings of equally many points; middle lies inside, so that the normals point away from it. paintOf picks the paint of each field, none leaves a hole */
export function loftRings({ parts, rings, middle, isClosed = true, paintOf }: { parts: TramParts; rings: Vector3[][]; middle: Vector3; isClosed?: boolean; paintOf?: (row: number, column: number) => PaintName | undefined }) {
  const places = rings.map((ring, i) => ring.map((position, k): Place => ({ position, normal: normalAt({ rings, i, k, isClosed, middle }) })))
  const count = rings[0].length
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < (isClosed ? count : count - 1); k++) {
    const next = (k + 1) % count
    const paint = paintOf ? paintOf(i - 1, k) : undefined
    if (paintOf && !paint) continue
    if (paint) parts.use({ paint })
    parts.quad([places[i - 1][k], places[i - 1][next], places[i][next], places[i][k]])
  }
}

function normalAt({ rings, i, k, isClosed, middle }: { rings: Vector3[][]; i: number; k: number; isClosed: boolean; middle: Vector3 }) {
  const count = rings[i].length
  const [before, after] = isClosed ? [(k + count - 1) % count, (k + 1) % count] : [Math.max(k - 1, 0), Math.min(k + 1, count - 1)]
  // a ring that has shrunk to a point has no direction of its own
  const row = rings[i][0].distanceTo(rings[i][Math.floor(count / 2)]) < 0.001 ? Math.max(i - 1, 0) : i
  const around = new Vector3().subVectors(rings[row][after], rings[row][before])
  const along = new Vector3().subVectors(rings[Math.min(i + 1, rings.length - 1)][k], rings[Math.max(i - 1, 0)][k])
  const normal = around.cross(along).normalize()
  return normal.dot(new Vector3().subVectors(rings[i][k], middle)) < 0 ? normal.negate() : normal
}
