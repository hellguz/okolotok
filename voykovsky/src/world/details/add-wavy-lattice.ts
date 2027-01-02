import { Color, type Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import type { FacadeJob } from '../facade-job'
import { scatter } from '../scatter'
import type { LatticeDetail } from './wall-detail'

/** Pieces of an upright bar between two level ones, and of a level bar between two uprights */
const steps = 4
const levelSteps = 2
const thickness = 0.006
/** Uprights in one welded panel; panels are set a little higher or lower than their neighbours */
const panelColumns = 9
const panelOffset = 0.2
/** Paint rubbed off the level bars makes them lighter */
const worn = 1.75

/** Hand-welded grille of flat steel: level bars with slow waves, and in every row uprights that lean the same way and bend like an S, in panels that do not quite meet */
export function addWavyLattice({ job: { face, layers: { metal } }, item: { corners, cell: [across, up], size, colour } }: { job: FacadeJob; item: LatticeDetail }) {
  const [a, b, c, d] = corners.map(([u, y, out]) => face.point(u, y, out))
  const length = a.distanceTo(b)
  const [columns, rows] = [Math.max(Math.round(length / across), 1), Math.max(Math.round(a.distanceTo(d) / up), 1)]
  const spot = (s: number, t: number) => a.clone().lerp(b, Math.min(Math.max(s, 0), 1)).lerp(d.clone().lerp(c, Math.min(Math.max(s, 0), 1)), Math.min(Math.max(t, 0), 1))
  const height = (s: number, row: number, panel: number) => (row + (row > 0 ? wander({ at: s * length, row, panel }) : 0)) / rows
  const paint = new Color(colour)
  const wasFine = metal.isFine
  metal.isFine = true
  for (let first = 0; first < columns; first += panelColumns) {
    const panel = first / panelColumns
    const last = Math.min(first + panelColumns, columns)
    for (let row = 0; row <= rows; row++) {
      const count = (last - first) * levelSteps
      // ends stop short of the next panel by a different length in every row
      const [from, to] = [first + 0.25 * scatter(row, panel + 5), last - 0.7 * scatter(row, panel + 6)]
      const path = Array.from({ length: count + 1 }, (_, k) => (from + ((to - from) * k) / count) / columns).map((s) => spot(s, height(s, row, panel)))
      addFlatBar({ builder: metal, path, side: d.clone().sub(a).normalize(), out: face.out, widths: path.map(() => size), colour: paint.clone().multiplyScalar(worn * (0.8 + 0.3 * scatter(row, panel + 11))) })
    }
    for (let row = 0; row < rows; row++) for (let i = first; i < last; i++) {
      if (scatter(i, row + 90) < 0.04) continue
      const foot = i + 0.1 + 0.25 * scatter(i, row + 20)
      const lean = 0.42 + 0.3 * (scatter(i, row + 40) - 0.5)
      const bend = 0.13 + 0.08 * scatter(i, row + 50)
      const line = Array.from({ length: steps + 1 }, (_, k) => {
        const t = k / steps
        const s = (foot + lean * t + bend * Math.sin(t * Math.PI * 2)) / columns
        return spot(s, height(s, row, panel) * (1 - t) + height(s, row + 1, panel) * t)
      })
      addFlatBar({ builder: metal, path: line, side: face.right, out: face.out, widths: line.map((_, k) => size * (0.8 + 0.7 * Math.sin((k / steps) * Math.PI))), colour: paint.clone().multiplyScalar(1.25 + 0.7 * scatter(i, row + 60)) })
    }
  }
  metal.isFine = wasFine
}

/** Slow waves of a level bar and the shift of its panel, as a share of the row height */
function wander({ at, row, panel }: { at: number; row: number; panel: number }) {
  const phase = scatter(row, panel + 3) * 6.28
  return panelOffset * (scatter(panel, 21) - 0.5) * 2 + 0.1 * Math.sin(at * 2.1 + phase) + 0.07 * Math.sin(at * 7.3 + phase * 2)
}

/** Flat steel facing outwards, seen from both sides, with its upper or right edge */
function addFlatBar({ builder, path, side, out, widths, colour }: { builder: MeshBuilder; path: Vector3[]; side: Vector3; out: Vector3; widths: number[]; colour: Color }) {
  const line = (s: number, d: number) => path.map((p, i) => p.clone().addScaledVector(side, (s * widths[i]) / 2).addScaledVector(out, (d * thickness) / 2))
  const turns = path[path.length - 1].clone().sub(path[0]).cross(side).dot(out) > 0
  const strips = [[line(-1, 1), line(1, 1)], [line(1, 1), line(1, -1)], [line(1, -1), line(-1, -1)]]
  for (const strip of strips) builder.grid({ points: turns ? strip : [strip[1], strip[0]], colour })
}
