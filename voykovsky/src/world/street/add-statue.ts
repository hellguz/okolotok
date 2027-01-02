import { Color } from 'three/webgpu'
import type { Spot } from './spot'

export type StatueKind = 'warrior' | 'warrior-mirrored' | 'winged' | 'bust' | 'mushroom' | 'deer'

type Point3 = [number, number, number]

const concrete = new Color('#a09f8b')
const bronze = new Color('#33403a')
const white = new Color('#dcdad2')
const patina = new Color('#4d4a3c')
const redGranite = new Color('#6b4a42')
const paleGranite = new Color('#8f8c86')
const cap = new Color('#a8523c')
const deerBrown = new Color('#8a6a48')
/** Height of the concrete pylon under a warrior */
const pylonHeight = 6.6
/** Height, half width, half depth, shift to the front and squareness of each ring from the cut chest to the crown */
const bustRings = [
  [3.28, 0.24, 0.19, 0, 0], [3.4, 0.27, 0.21, 0, 0], [3.55, 0.42, 0.26, 0.01, 0.15], [3.75, 0.6, 0.3, 0.02, 0.35], [3.95, 0.7, 0.3, 0.01, 0.5], [4.08, 0.69, 0.27, 0, 0.45], [4.18, 0.56, 0.23, -0.02, 0.25],
  [4.27, 0.3, 0.19, -0.01, 0], [4.35, 0.18, 0.17, 0, 0], [4.45, 0.165, 0.18, 0.03, 0], [4.53, 0.19, 0.225, 0.06, 0], [4.66, 0.225, 0.26, 0.05, 0], [4.82, 0.24, 0.28, 0.02, 0], [4.98, 0.225, 0.255, 0, 0], [5.09, 0.15, 0.17, -0.01, 0], [5.14, 0.01, 0.01, -0.01, 0],
]

/** Every statue and monument, only as a generic silhouette with the right place, size, pedestal and pose. To drop them all, delete this file and its line in add-street-object.ts */
export function addStatue({ spot, kind }: { spot: Spot; kind: StatueKind }) {
  if (kind === 'warrior') addWarrior({ spot, side: 1 })
  if (kind === 'warrior-mirrored') addWarrior({ spot, side: -1 })
  if (kind === 'winged') addWinged(spot)
  if (kind === 'bust') addBust(spot)
  if (kind === 'mushroom') addMushroom(spot)
  if (kind === 'deer') addDeer(spot)
}

/** Caped figure with one raised arm on a tapered pylon beside the bridge */
function addWarrior({ spot, side }: { spot: Spot; side: 1 | -1 }) {
  addTapered({ spot, from: -0.6, to: 1.1, low: [1.5, 1.5], high: [1.42, 1.42] })
  addTapered({ spot, from: 1.1, to: 1.35, low: [1.42, 1.42], high: [1.18, 1.18] })
  addTapered({ spot, from: 1.35, to: pylonHeight - 0.25, low: [1.18, 1.18], high: [0.98, 0.98] })
  addTapered({ spot, from: pylonHeight - 0.25, to: pylonHeight, low: [0.86, 0.86], high: [0.84, 0.84] })
  const y = pylonHeight
  const limb = (path: Point3[], radii: number[]) => spot.tube({ material: 'metal', path: path.map(([u, h, w]): Point3 => [u * side, h + y, w]), radii, sides: 10, colour: bronze })
  limb([[-0.28, 0, 0], [-0.26, 0.75, 0.05], [-0.2, 1.75, 0]], [0.19, 0.17, 0.26])
  limb([[0.34, 0, 0.35], [0.3, 0.8, 0.32], [0.18, 1.75, 0.02]], [0.19, 0.17, 0.26])
  limb([[0, 1.55, 0], [0, 2, 0], [0, 2.75, 0.03], [0, 3.05, 0], [0, 3.2, 0]], [0.42, 0.37, 0.5, 0.36, 0.13])
  limb([[0, 3.1, 0.02], [0, 3.25, 0.03], [0, 3.45, 0.04], [0, 3.62, 0.03], [0, 3.72, 0.02]], [0.12, 0.2, 0.23, 0.18, 0.02])
  limb([[0.42, 2.9, 0], [0.85, 3.2, 0.2], [1.05, 3.85, 0.35]], [0.17, 0.14, 0.1])
  limb([[-0.42, 2.9, 0], [-0.72, 2.35, 0.1], [-0.5, 1.95, 0.42]], [0.17, 0.14, 0.11])
  // the cape falls from both shoulders and swings to one side
  const [a, b, c, d]: Point3[] = [[-0.5, 3, -0.18], [0.5, 3, -0.18], [0.75, 0.35, -0.7], [-1.05, 0.3, -0.8]].map(([u, h, w]) => [u * side, h + y, w])
  spot.quad({ material: 'metal', corners: [a, b, c, d], colour: bronze })
  spot.quad({ material: 'metal', corners: [a, d, [-0.45 * side, y + 0.6, -0.1], [-0.4 * side, y + 2.4, 0]], colour: bronze })
}

/** Four sloping sides and a lid */
function addTapered({ spot, from, to, low, high, colour = concrete }: { spot: Spot; from: number; to: number; low: [number, number]; high: [number, number]; colour?: Color }) {
  const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]]
  corners.forEach(([u, w], i) => {
    const [v, x] = corners[(i + 1) % 4]
    spot.quad({ material: 'stone', corners: [[u * low[0], from, w * low[1]], [v * low[0], from, x * low[1]], [v * high[0], to, x * high[1]], [u * high[0], to, w * high[1]]], colour })
  })
  spot.quad({ material: 'stone', corners: [[-high[0], to, high[1]], [high[0], to, high[1]], [high[0], to, -high[1]], [-high[0], to, -high[1]]], colour })
}

/** Slender white shape with a curved wing on two round steps */
function addWinged(spot: Spot) {
  for (const [y, radius] of [[0.2, 1.7], [0.4, 1.25]]) spot.turned({ material: 'stone', at: [0, 0], profile: [[-0.4, radius], [y, radius], [y, 0.01]], sides: 24, colour: white })
  const body: Point3[] = [[0, 0.4, 0], [0.1, 1.1, 0], [-0.12, 1.9, 0], [0.05, 2.7, 0], [0.12, 3.4, 0], [0.05, 4.2, 0]]
  spot.tube({ material: 'plaster', path: body, radii: [0.34, 0.24, 0.28, 0.24, 0.16, 0.02], sides: 12, colour: white })
  const wing: [number, number][] = [[-0.05, 1.7], [-0.75, 2], [-0.95, 2.6], [-0.6, 3.1], [0, 3.2]]
  spot.slab({ material: 'plaster', outline: wing, from: -0.06, to: 0.06, colour: white })
}

/** Generic bust on a tall stone plinth with three steps */
function addBust(spot: Spot) {
  for (const [half, y] of [[2.6, 0.16], [2.15, 0.32], [1.7, 0.48]]) spot.box({ material: 'stone', min: [-half, -0.4, -half], max: [half, y, half], colour: paleGranite })
  addTapered({ spot, from: 0.48, to: 0.86, low: [0.95, 0.95], high: [0.9, 0.9], colour: redGranite })
  addTapered({ spot, from: 0.86, to: 0.98, low: [0.9, 0.9], high: [0.68, 0.68], colour: redGranite })
  addTapered({ spot, from: 0.98, to: 3.1, low: [0.68, 0.68], high: [0.6, 0.6], colour: redGranite })
  addTapered({ spot, from: 3.1, to: 3.28, low: [0.74, 0.74], high: [0.74, 0.74], colour: redGranite })
  spot.box({ material: 'metal', min: [-0.36, 1.9, 0.62], max: [0.36, 2.25, 0.67], colour: patina })
  addRings({ spot, rings: smoothRings({ rings: bustRings, steps: 5 }) })
  // coat collar
  for (const side of [-1, 1]) spot.tube({ material: 'metal', path: [[side * 0.2, 4.3, -0.02], [side * 0.17, 4.2, 0.17], [side * 0.08, 3.98, 0.3], [side * 0.02, 3.72, 0.33]], radii: [0.045, 0.05, 0.045, 0.02], sides: 10, colour: patina })
}

/** Closed skin over the rings */
function addRings({ spot, rings }: { spot: Spot; rings: number[][] }) {
  const sides = 40
  rings.slice(1).forEach((ring, i) => {
    for (let k = 0; k < sides; k++) spot.quad({ material: 'metal', corners: [ringPoint(rings[i], k / sides), ringPoint(rings[i], (k + 1) / sides), ringPoint(ring, (k + 1) / sides), ringPoint(ring, k / sides)], colour: patina })
  })
}

function ringPoint([y, wide, deep, shift, square]: number[], share: number): Point3 {
  const turn = share * Math.PI * 2
  const [s, c] = [Math.sin(turn), Math.cos(turn)]
  const power = 1 - square * 0.4
  return [Math.sign(s) * Math.abs(s) ** power * wide, y, Math.sign(c) * Math.abs(c) ** power * deep + shift]
}

/** Extra rings between the given ones along a smooth curve */
function smoothRings({ rings, steps }: { rings: number[][]; steps: number }) {
  const last = rings.length - 1
  return Array.from({ length: last * steps + 1 }, (_, n) => {
    const i = Math.min(Math.floor(n / steps), last - 1)
    const t = n / steps - i
    const [a, b, c, d] = [rings[Math.max(i - 1, 0)], rings[i], rings[i + 1], rings[Math.min(i + 2, last)]]
    return b.map((value, k) => value + 0.5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * value + 4 * c[k] - d[k] + t * (3 * (value - c[k]) + d[k] - a[k]))))
  })
}

function addMushroom(spot: Spot) {
  spot.turned({ material: 'plaster', at: [0, 0], profile: [[-0.1, 0.2], [0.35, 0.15], [0.7, 0.13]], colour: white })
  spot.turned({ material: 'plaster', at: [0, 0], profile: [[0.62, 0.05], [0.64, 0.45], [0.8, 0.4], [0.95, 0.22], [1, 0.01]], sides: 14, colour: cap })
}

function addDeer(spot: Spot) {
  for (const [u, w] of [[-0.35, 0.12], [-0.35, -0.12], [0.35, 0.12], [0.35, -0.12]]) spot.tube({ material: 'plaster', path: [[u, -0.1, w], [u, 0.6, w]], radii: [0.04, 0.06], sides: 6, colour: deerBrown })
  spot.tube({ material: 'plaster', path: [[-0.52, 0.72, 0], [-0.4, 0.72, 0], [0.35, 0.74, 0], [0.5, 0.95, 0], [0.62, 1.2, 0]], radii: [0.03, 0.18, 0.18, 0.12, 0.08], sides: 8, colour: deerBrown })
  spot.tube({ material: 'plaster', path: [[0.56, 1.24, 0], [0.7, 1.24, 0], [0.88, 1.16, 0]], radii: [0.06, 0.09, 0.04], sides: 8, colour: deerBrown })
}
