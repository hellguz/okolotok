import type { Color } from 'three/webgpu'
import type { Point2 } from '../area'
import { Spot, type Point3 } from '../street/spot'
import type { StreetParts } from '../street/street-parts'
import type { HallPaints } from './add-hall'
import type { HallBlock, HallDormer } from './railway'

/** How far the small roof stands out over the front, and its thickness */
const [overhang, thick] = [0.3, 0.12]
/** The main roof lies this much above the line of its underside */
const roofThick = 0.17
const slats = 7

/** Small gable with a louvre in the roof on the town side; its ridge runs back until it meets the slope */
export function addHallDormer({ parts, hall, angle, block: { v: [, far], eaves }, slope, dormer: { u: [west, east], v, foot, tip }, paints }: { parts: StreetParts; hall: Spot; angle: number; block: HallBlock; slope: number; dormer: HallDormer; paints: HallPaints }) {
  const spot = new Spot({ parts, origin: hall.point([(west + east) / 2, 0, v]), angle })
  const half = (east - west) / 2
  const depthAt = (y: number) => far - (y - eaves - roofThick) / slope - v
  const steep = Math.hypot(half, tip - foot)
  for (const side of [-1, 1]) {
    const [low, high, back]: Point3[] = [[side * half, foot, overhang], [0, tip, overhang], [0, tip, depthAt(tip)]]
    const valley: Point3 = [side * half, foot, Math.min(depthAt(foot), overhang - 0.01)]
    addFace({ parts, spot, points: side > 0 ? [low, valley, back, high] : [low, high, back, valley], uv: [[overhang, 0], [valley[2], 0], [back[2], steep], [overhang, steep]], isTurned: side < 0, colour: paints.roof })
  }
  const ridge: Point3[] = [[0, tip + 0.03, overhang + 0.02], [0, tip + 0.03, depthAt(tip)]]
  spot.tube({ material: 'metal', path: ridge, radii: [0.07, 0.07], sides: 6, colour: paints.ridge })
  const front: Point2[] = [[-half, foot - thick], [half, foot - thick], [half, foot], [0, tip], [-half, foot]]
  spot.slab({ material: 'metal', outline: front, from: overhang - 0.05, to: overhang, colour: paints.edge })
  const field: Point2[] = [[-half * 0.72, foot + 0.02], [half * 0.72, foot + 0.02], [0, foot + (tip - foot) * 0.74]]
  spot.slab({ material: 'paintedPlaster', outline: field, from: overhang, to: overhang + 0.02, colour: paints.verge })
  for (let k = 0; k < slats; k++) {
    const share = (k + 0.5) / slats
    const wide = half * 0.6 * (1 - share)
    const y = foot + 0.05 + (tip - foot) * 0.66 * share
    spot.box({ material: 'metal', min: [-wide, y, overhang], max: [wide, y + 0.035, overhang + 0.05], colour: paints.sill })
  }
}

/** Tiled quad with a place in the picture of the tiles for each corner */
function addFace({ parts, spot, points, uv, isTurned, colour }: { parts: StreetParts; spot: Spot; points: Point3[]; uv: Point2[]; isTurned: boolean; colour: Color }) {
  const [a, b, c, d] = points.map((point) => spot.point(point))
  const [p, q, r, s] = isTurned ? [uv[0], uv[3], uv[2], uv[1]] : uv
  const builder = parts.at({ material: 'waveTile', x: spot.origin.x, z: spot.origin.z })
  builder.triangle(a, b, c, colour, [...p, ...q, ...r])
  builder.triangle(a, c, d, colour, [...p, ...r, ...s])
}
