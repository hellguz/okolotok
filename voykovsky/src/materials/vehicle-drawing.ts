import type { VehicleShape } from '../geometry/create-vehicle-shape'
import type { Outline } from '../geometry/vehicle-body'
import type { PaintSheet, Point } from './paint-sheet'
import { vehicleFinishes as finishes } from './vehicle-finishes'

/** Everything a drawing of one side of a vehicle needs */
export interface VehicleDrawing { sheet: PaintSheet; shape: VehicleShape }

/** Gap between two pieces of sheet metal */
export const seam = { width: 0.008, finish: finishes.gap }

/** Outline with its corners cut round */
export function rounded(outline: Outline, radius: number): Point[] {
  return outline.flatMap((corner, i) => {
    const [before, after] = [outline[(i + outline.length - 1) % outline.length], outline[(i + 1) % outline.length]]
    const [from, to] = [towards({ corner, other: before, radius }), towards({ corner, other: after, radius })]
    return steps(5).map((t): Point => [bend(from[0], corner[0], to[0], t), bend(from[1], corner[1], to[1], t)])
  })
}

export function shrunk(outline: Outline, by: number): Outline {
  const [x, y] = [0, 1].map((k) => outline.reduce((sum, point) => sum + point[k], 0) / outline.length)
  return outline.map(([px, py]) => [px - Math.sign(px - x) * by, py - Math.sign(py - y) * by])
}

export function box(left: number, low: number, right: number, high: number): Outline {
  return [[left, low], [right, low], [right, high], [left, high]]
}

export function oval(x: number, y: number, radiusX: number, radiusY: number): Point[] {
  return Array.from({ length: 40 }, (_, i) => [x + Math.cos((i / 40) * Math.PI * 2) * radiusX, y + Math.sin((i / 40) * Math.PI * 2) * radiusY])
}

/** Even shares from 0 to 1 */
export function steps(count: number) {
  return Array.from({ length: count + 1 }, (_, i) => i / count)
}

function bend(from: number, corner: number, to: number, t: number) {
  return from * (1 - t) ** 2 + corner * 2 * t * (1 - t) + to * t * t
}

function towards({ corner, other, radius }: { corner: Point; other: Point; radius: number }): Point {
  const distance = Math.hypot(other[0] - corner[0], other[1] - corner[1])
  const share = Math.min(radius / distance, 0.5)
  return [corner[0] + (other[0] - corner[0]) * share, corner[1] + (other[1] - corner[1]) * share]
}
