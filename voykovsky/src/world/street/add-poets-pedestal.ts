import { Color } from 'three/webgpu'
import { poetsPedestal } from '../../monuments/poets-pedestal'
import { addBar } from './add-bar'
import type { Point3, Spot } from './spot'

const granite = new Color('#8d8579')
const base = new Color('#837c72')
const step = new Color('#a39c90')
const bronze = new Color('#2f2c24')
const ground = new Color('#26241e')
/** Radius of the round corners that stand out of the faces, how far they do, and pieces of their round */
const corner = 0.2
const bay = 0.05
const pieces = 6

/** Height and half width and half depth of every edge, from the lowest step up; two of the same height make a tread */
const steps: [number, number, number][][] = [
  [[-0.4, 3.3, 2.85], [0.14, 3.3, 2.85], [0.16, 3.28, 2.83]],
  [[0.1, 2.72, 2.27], [0.42, 2.72, 2.27], [0.44, 2.7, 2.25]],
  [[0.4, 2.15, 1.7], [0.74, 2.15, 1.7], [0.76, 2.13, 1.68]],
]
const block: [number, number, number][] = [
  [0.7, 1.62, 1.16], [1.2, 1.62, 1.16], [1.23, 1.6, 1.14], [1.27, 1.54, 1.08], [1.33, 1.48, 1.02], [1.36, 1.47, 1.01], [1.66, 1.47, 1.01],
  [1.69, 1.49, 1.03], [1.73, 1.49, 1.03], [1.76, 1.45, 0.99], [1.8, 1.39, 0.93], [1.84, 1.36, 0.9], [2.72, 1.36, 0.9],
  [2.75, 1.38, 0.92], [2.78, 1.38, 0.92], [2.8, 1.42, 0.96], [2.84, 1.49, 1.03], [2.86, 1.52, 1.06], [2.93, 1.52, 1.06], [2.95, 1.5, 1.04], [2.98, 1.4, 0.94], [poetsPedestal.top, 1.38, 0.92],
]
const plaque = { half: 0.58, frame: 0.055 }

/** Granite pedestal of the monument to Goethe and Schiller on three steps; the bronze and its letters are a model of their own, see src/monuments */
export function addPoetsPedestal({ spot }: { spot: Spot }) {
  for (const profile of steps) addStep({ spot, profile })
  block.slice(1).forEach((upper, i) => addCourse({ spot, lower: block[i], upper }))
  const [, w, d] = block[block.length - 1]
  spot.quad({ material: 'plinth', corners: [[-w, poetsPedestal.top, d], [w, poetsPedestal.top, d], [w, poetsPedestal.top, -d], [-w, poetsPedestal.top, -d]], colour: granite })
  addPlaque(spot)
}

/** Step of blocks with open joints */
function addStep({ spot, profile }: { spot: Spot; profile: [number, number, number][] }) {
  const [, [, w, d], [top, innerW, innerD]] = profile
  profile.slice(1).forEach(([y1, w1, d1], i) => {
    const [y0, w0, d0] = profile[i]
    for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) spot.quad({ material: 'plinth', corners: [[a[0] * w0, y0, a[1] * d0], [b[0] * w0, y0, b[1] * d0], [b[0] * w1, y1, b[1] * d1], [a[0] * w1, y1, a[1] * d1]], colour: step })
  })
  spot.quad({ material: 'plinth', corners: [[-innerW, top, innerD], [innerW, top, innerD], [innerW, top, -innerD], [-innerW, top, -innerD]], colour: step })
  const low = profile[0][0]
  for (const share of [-0.62, -0.2, 0.23, 0.64]) for (const side of [-1, 1]) {
    addJoint({ spot, from: [share * w, low, side * (d + 0.001)], to: [share * w, top, side * (d + 0.001)], across: [1, 0, 0] })
    addJoint({ spot, from: [side * (w + 0.001), low, share * d], to: [side * (w + 0.001), top, share * d], across: [0, 0, 1] })
    addJoint({ spot, from: [share * w, top + 0.001, side * innerD], to: [share * w, top + 0.001, side * (innerD - 0.7)], across: [1, 0, 0] })
  }
}

function addJoint({ spot, from, to, across }: { spot: Spot; from: Point3; to: Point3; across: Point3 }) {
  addBar({ spot, material: 'plinth', from, to, across, wide: 0.008, thick: 0.002, colour: ground })
}

/** One moulding all around the block, whose corners stand out like quarter columns */
function addCourse({ spot, lower, upper }: { spot: Spot; lower: [number, number, number]; upper: [number, number, number] }) {
  const [low, high] = [lower, upper].map((edge) => outlineOf(edge))
  const colour = upper[0] <= 1.36 ? base : granite
  low.forEach((a, i) => {
    const next = (i + 1) % low.length
    spot.quad({ material: 'plinth', corners: [a, low[next], high[next], high[i]], colour })
  })
}

/** Counter-clockwise from above, starting on the front at the left */
function outlineOf([y, w, d]: [number, number, number]): Point3[] {
  const front: [number, number][] = [[-w + corner, d - bay], [w - corner, d - bay], ...roundOf({ w, d })]
  const right: [number, number][] = [[w - bay, d - corner], [w - bay, corner - d], ...roundOf({ w, d }).map(([u, z]): [number, number] => [u, -z]).reverse()]
  return [...front, ...right, ...[...front, ...right].map(([u, z]): [number, number] => [-u, -z])].map(([u, z]): Point3 => [u, y, z])
}

/** Quarter circle from the front round to the right */
function roundOf({ w, d }: { w: number; d: number }) {
  return Array.from({ length: pieces + 1 }, (_, i): [number, number] => {
    const turn = (i / pieces) * (Math.PI / 2)
    return [w - corner + Math.sin(turn) * corner, d - corner + Math.cos(turn) * corner]
  })
}

/** Bronze plate with a moulded frame and four round bolts, behind the letters */
function addPlaque(spot: Spot) {
  const { half, frame } = plaque
  const { letters, back, face } = poetsPedestal
  const [low, high] = [letters - 0.29, letters + 0.29]
  spot.box({ material: 'metal', min: [-half, low, back], max: [half, high, face], colour: ground })
  const rims: { from: Point3; to: Point3; across: Point3 }[] = [
    { from: [-half, low, face], to: [half, low, face], across: [0, 1, 0] }, { from: [-half, high, face], to: [half, high, face], across: [0, 1, 0] },
    { from: [-half, low, face], to: [-half, high, face], across: [1, 0, 0] }, { from: [half, low, face], to: [half, high, face], across: [1, 0, 0] },
  ]
  for (const rim of rims) {
    addBar({ spot, ...rim, wide: frame, thick: 0.03, colour: bronze })
    addBar({ spot, ...rim, wide: frame * 0.45, thick: 0.05, colour: bronze })
  }
  for (const u of [-1, 1]) for (const y of [low, high]) spot.tube({ material: 'metal', path: [[u * half, y, face], [u * half, y, face + 0.035], [u * half, y, face + 0.05]], radii: [0.05, 0.045, 0.002], sides: 12, colour: bronze })
}
