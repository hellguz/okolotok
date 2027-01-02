import { Vector3 } from 'three/webgpu'
import { Face } from '../../geometry/face'
import type { Building, Point2 } from '../area'
import type { VillageHouse, VillageRoofForm } from './village-house'

/** One box of a house with its own roof; u and w are metres along the axes of the house, x across the ridge in the profile */
export interface HousePart {
  role: 'main' | 'extension'
  rect: { u0: number; u1: number; w0: number; w1: number }
  corners: Point2[]
  /** Walls in the order front +w, +u, -w, -u */
  faces: Face[]
  eaves: number
  form: VillageRoofForm
  /** Index of the face below the first eaves; gables are the two next to it */
  eavesFace: number
  /** Roof line across the ridge: share of the width from that face and height above the eaves */
  profile: Point2[]
}

interface Axes { origin: Point2; right: Point2; out: Point2 }
interface Rect { u0: number; u1: number; w0: number; w1: number }

const nearby = 0.6
const smallest = 1.4
const mostParts = 4

/** Splits the outline into right-angled boxes, the largest one first; outlines that do not fit become one box */
export function planVillageHouse({ building, village }: { building: Building; village: VillageHouse }) {
  const { points } = building.rings[0]
  const axes = findAxes(points)
  const flat = points.map((point): Point2 => toAxes({ axes, point }))
  const [main, ...others] = splitOutline(flat)
  const { groundTop, height, levels } = building
  const eaves = groundTop + Math.max(height, 2.4)
  const isWide = main.u1 - main.u0 >= main.w1 - main.w0
  const parts = [createPart({ axes, rect: main, role: 'main', eaves, form: village.roof.form, eavesFace: isWide ? 0 : 1, rise: village.roof.rise })]
  for (const rect of others) {
    const eavesFace = findFreeSide({ rect, main })
    const low = groundTop + Math.min(levels > 1 ? 2.9 : 2.35, height - 0.25)
    const depth = eavesFace % 2 === 0 ? rect.w1 - rect.w0 : rect.u1 - rect.u0
    // deep extensions get a ridge of their own that runs into the house
    if (depth > 4.5) parts.push(createPart({ axes, rect, role: 'extension', eaves: low, form: 'gable', eavesFace: (eavesFace + 1) % 4 }))
    else {
      // under the eaves of the house there is less room than against its gable
      const room = eavesFace % 2 === (isWide ? 0 : 1) && village.roof.form !== 'lean' ? Math.max(eaves - low - 0.06, 0.15) : 0.9
      parts.push(createPart({ axes, rect, role: 'extension', eaves: low, form: 'lean', eavesFace, rise: Math.min(depth * 0.28, room) }))
    }
  }
  return { parts, ground: groundTop }
}

function findAxes(points: Point2[]): Axes {
  const edges = points.map((a, i) => ({ a, b: points[(i + 1) % points.length] }))
  const { a, b } = edges.reduce((best, edge) => (lengthOf(edge) > lengthOf(best) ? edge : best))
  const length = lengthOf({ a, b })
  const right: Point2 = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  return { origin: a, right, out: [-right[1], right[0]] }
}

function lengthOf({ a, b }: { a: Point2; b: Point2 }) {
  return Math.hypot(b[0] - a[0], b[1] - a[1])
}

function toAxes({ axes: { origin, right, out }, point: [x, z] }: { axes: Axes; point: Point2 }): Point2 {
  const [dx, dz] = [x - origin[0], z - origin[1]]
  return [dx * right[0] + dz * right[1], dx * out[0] + dz * out[1]]
}

function splitOutline(points: Point2[]): Rect[] {
  const [us, ws] = [0, 1].map((k) => mergeNear(points.map((point) => point[k])))
  const isFree = us.slice(1).map((u, i) => ws.slice(1).map((w, k) => isInside({ points, at: [(u + us[i]) / 2, (w + ws[k]) / 2] })))
  const rects: Rect[] = []
  while (rects.length < mostParts) {
    const best = findLargest({ us, ws, isFree })
    if (!best) break
    rects.push({ u0: us[best[0]], u1: us[best[1]], w0: ws[best[2]], w1: ws[best[3]] })
    for (let i = best[0]; i < best[1]; i++) for (let k = best[2]; k < best[3]; k++) isFree[i][k] = false
  }
  const whole = { u0: us[0], u1: us[us.length - 1], w0: ws[0], w1: ws[ws.length - 1] }
  return rects.length && areaOf(rects[0]) > areaOf(whole) * 0.35 ? rects : [whole]
}

function areaOf({ u0, u1, w0, w1 }: Rect) {
  return (u1 - u0) * (w1 - w0)
}

function mergeNear(values: number[]) {
  const sorted = values.toSorted((a, b) => a - b)
  return sorted.filter((value, i) => i === 0 || value - sorted[i - 1] > nearby)
}

function isInside({ points, at: [x, y] }: { points: Point2[]; at: Point2 }) {
  return points.filter(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]
    return ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)
  }).length % 2 === 1
}

function findLargest({ us, ws, isFree }: { us: number[]; ws: number[]; isFree: boolean[][] }) {
  let best: number[] | undefined
  let most = smallest * smallest
  for (let a = 0; a < us.length - 1; a++) for (let b = a + 1; b < us.length; b++) for (let c = 0; c < ws.length - 1; c++) for (let d = c + 1; d < ws.length; d++) {
    const size = (us[b] - us[a]) * (ws[d] - ws[c])
    if (size <= most || Math.min(us[b] - us[a], ws[d] - ws[c]) < smallest) continue
    if (!isFree.slice(a, b).every((row) => row.slice(c, d).every(Boolean))) continue
    best = [a, b, c, d]
    most = size
  }
  return best
}

/** Face of an extension that looks away from the house */
function findFreeSide({ rect, main }: { rect: Rect; main: Rect }) {
  const gaps = [rect.w1 - main.w1, rect.u1 - main.u1, main.w0 - rect.w0, main.u0 - rect.u0]
  return gaps.indexOf(Math.max(...gaps))
}

function createPart({ axes, rect, role, eaves, form, eavesFace, rise }: { axes: Axes; rect: Rect; role: HousePart['role']; eaves: number; form: VillageRoofForm; eavesFace: number; rise?: number }): HousePart {
  const { u0, u1, w0, w1 } = rect
  const corners = [[u0, w0], [u1, w0], [u1, w1], [u0, w1]].map(([u, w]): Point2 => [axes.origin[0] + axes.right[0] * u + axes.out[0] * w, axes.origin[1] + axes.right[1] * u + axes.out[1] * w])
  const [a, b, c, d] = corners.map(([x, z]) => new Vector3(x, 0, z))
  const faces = [new Face({ from: d, to: c }), new Face({ from: c, to: b }), new Face({ from: b, to: a }), new Face({ from: a, to: d })]
  const width = faces[(eavesFace + 1) % 4].length
  return { role, rect, corners, faces, eaves, form, eavesFace, profile: findProfile({ form, width, rise }) }
}

function findProfile({ form, width, rise }: { form: VillageRoofForm; width: number; rise: number | undefined }): Point2[] {
  if (form === 'lean') return [[0, 0], [1, rise ?? width * 0.2]]
  if (form === 'broken') {
    const high = rise ?? Math.min(width * 0.46, 3.6)
    return [[0, 0], [0.16, high * 0.68], [0.5, high], [0.84, high * 0.68], [1, 0]]
  }
  return [[0, 0], [0.5, rise ?? Math.min(width * (form === 'hip' ? 0.27 : 0.36), 3.4)], [1, 0]]
}
