import { Vector3 } from 'three/webgpu'
import { Face } from '../../geometry/face'
import { addWindowUnit } from '../add-window-unit'
import { scatter } from '../scatter'
import { addMoulding } from './add-moulding'
import type { RoofJob } from './add-town-roof'
import { findLayer } from './find-layer'
import type { RoofGable } from './town-design'
import { traceHole } from './trace-hole'

const depth = 0.1

/** Wall between the eaves and the slopes of the roof, with the windows of the attic */
export function addGableWall({ job: { layers, town, top, colours: { wall, trim, frame }, building: { id } }, gable: { line: [ax, az, bx, bz], triangles, windows, isFree } }: { job: RoofJob; gable: RoofGable }) {
  const face = new Face({ from: new Vector3(bx, 0, bz), to: new Vector3(ax, 0, az) })
  const builder = layers[findLayer({ layers, skin: town.skin })]
  for (let i = 0; i < triangles.length; i += 6) {
    const spots = [0, 2, 4].map((k) => [face.length - triangles[i + k], triangles[i + k + 1]])
    const [p, q, r] = isTurned(spots) ? [spots[0], spots[2], spots[1]] : spots
    builder.triangle(face.point(p[0], top + p[1], 0), face.point(q[0], top + q[1], 0), face.point(r[0], top + r[1], 0), wall, [p, q, r].flat())
  }
  if (!isFree) return
  windows.forEach(([a, b, low, high], i) => {
    const rect = [face.length - b, face.length - a, top + low, top + high]
    const [u0, u1, y0, y1] = rect
    for (const [p, q, r, s] of [[[u0, y0], [u0, y1], 0, -depth], [[u1, y1], [u1, y0], 0, -depth], [[u0, y1], [u1, y1], 0, -depth], [[u1, y0], [u0, y0], 0, -depth]] satisfies [number[], number[], number, number][]) layers.plaster.quad(face.point(p[0], p[1], r), face.point(p[0], p[1], s), face.point(q[0], q[1], s), face.point(q[0], q[1], r), [0, 0, depth, 1], wall)
    addWindowUnit({ layers, face, rect, d: -depth + 0.02, age: 'wood', room: 'home', seed: scatter(id % 9973, 300 + i), colour: frame, cells: [[0, 0.5, 0, 1], [0.5, 1, 0, 1]] })
    if (town.surround !== 'none') addMoulding({ builder: layers.plaster, face, path: traceHole({ rect, rise: 0 }), width: 0.12, depth: 0.025, colour: trim })
    face.box({ builder: layers.plaster, min: [u0 - 0.07, y0 - 0.08, 0], max: [u1 + 0.07, y0, 0.1], colour: trim })
  })
}

function isTurned([[a, b], [c, d], [e, f]]: number[][]) {
  return (c - a) * (f - b) - (d - b) * (e - a) < 0
}
