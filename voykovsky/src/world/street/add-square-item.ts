import { CatmullRomCurve3, Color, Vector3 } from 'three/webgpu'
import type { SquareItemKind } from '../area'
import { billPlaces, billsOnColumn } from '../../materials/bill-places'
import { addBar } from './add-bar'
import { addBikeRack } from './add-bike-rack'
import { addCafeTable } from './add-cafe-table'
import { addPlanter } from './add-planter'
import { addPoetsPedestal } from './add-poets-pedestal'
import { addStoneFountain } from './add-stone-fountain'
import type { Point3, Spot } from './spot'

const iron = new Color('#1f2325')
const greenIron = new Color('#24382f')
const wood = new Color('#7d5535')
const paleStone = new Color('#a69c8a')
const zinc = new Color('#73797a')
const soil = new Color('#3a3024')
const paper = new Color('#ffffff')
const paste = new Color('#b9b4a6')
const glaze = new Color('#4b5355')
const hole = new Color('#15181a')
const enamel = new Color('#dcdcd6')
const paleWood = new Color('#a57f55')
/** Depth and height of the curved bench from its front edge to the top of the back */
const seatLine = [[0.33, 0.4], [0.27, 0.44], [0.1, 0.425], [-0.08, 0.405], [-0.2, 0.44], [-0.27, 0.56], [-0.32, 0.72], [-0.37, 0.86]]
const curvedSlats = 21

/** Depth and height of the slats of the bench, seat first */
const slats: [number, number][] = [[0.26, 0.445], [0.17, 0.45], [0.08, 0.445], [-0.01, 0.437], [-0.1, 0.43]]
const backSlats: [number, number][] = [[-0.2, 0.55], [-0.232, 0.65], [-0.264, 0.75], [-0.296, 0.85]]
/** Bars from the hole to the rim along each side of a tree grate */
const grateBars = 13

type Draw = (options: { spot: Spot; design: number }) => void

const draw: Record<SquareItemKind, Draw> = {
  'slat-bench': addSlatBench, 'iron-bollard': addBollard, 'tree-grate': addTreeGrate, 'litfass-column': addLitfassColumn, 'bike-rack': addBikeRack, 'cafe-table': addCafeTable,
  'name-post': addNamePost, planter: addPlanter, 'post-bin': addPostBin, 'stone-fountain': addStoneFountain, 'menu-board': addMenuBoard, poets: addPoetsPedestal,
}

/** Furniture of an old German town square */
export function addSquareItem({ spot, kind, design = 0 }: { spot: Spot; kind: SquareItemKind; design?: number }) {
  draw[kind]({ spot, design })
}

/** Design 0 is one curve of narrow slats on arched feet, as in front of the theatre in Weimar; 1 has no back and 2 has scrolled arm rests */
function addSlatBench({ spot, design }: { spot: Spot; design: number }) {
  if (design === 0) return addCurvedBench(spot)
  const hasBack = design !== 1
  for (const u of [-0.72, 0.72]) {
    const feet: [number, number][][] = [
      [[0.3, 0], [0.27, 0.04], [0.21, 0.14], [0.23, 0.28], [0.28, 0.38], [0.27, 0.42]],
      hasBack ? [[-0.34, 0], [-0.28, 0.05], [-0.15, 0.2], [-0.13, 0.36], [-0.17, 0.5], [-0.33, 0.93]] : [[-0.18, 0], [-0.15, 0.04], [-0.09, 0.14], [-0.11, 0.28], [-0.16, 0.38], [-0.13, 0.42]],
      [[0.28, 0.41], [0.1, 0.415], [-0.14, 0.4]],
      [[0.215, 0.16], [0.06, 0.27], [-0.13, 0.2]],
      ...(hasBack ? [[[0.24, 0.43], [0.27, 0.55], [0.3, 0.62], [0.26, 0.67], [0.1, 0.66], [-0.1, 0.63], [-0.23, 0.66]] satisfies [number, number][]] : []),
    ]
    for (const path of feet) spot.tube({ material: 'metal', path: path.map(([w, y]): Point3 => [u, y, w]), radii: path.map((_, i) => (i === 0 ? 0.028 : 0.02)), sides: 6, colour: iron })
  }
  for (const [w, y] of slats.filter(([w]) => hasBack || w > -0.15)) addBar({ spot, from: [-0.92, y, w], to: [0.92, y, w], across: [0, 0, 1], wide: 0.075, thick: 0.034, colour: wood })
  if (hasBack) for (const [w, y] of backSlats) addBar({ spot, from: [-0.92, y, w], to: [0.92, y, w], across: [0, 1, -0.32], wide: 0.078, thick: 0.03, colour: wood })
}

function addCurvedBench(spot: Spot) {
  const curve = new CatmullRomCurve3(seatLine.map(([w, y]) => new Vector3(0, y, w)))
  for (let i = 0; i < curvedSlats; i++) {
    const [{ y, z }, along] = [curve.getPointAt((i + 0.5) / curvedSlats), curve.getTangentAt((i + 0.5) / curvedSlats)]
    addBar({ spot, from: [-1, y, z], to: [1, y, z], across: [0, along.y, along.z], wide: 0.042, thick: 0.03, colour: paleWood })
  }
  for (const u of [-0.68, 0.68]) {
    const carrier = Array.from({ length: 12 }, (_, i) => curve.getPointAt(i / 11).add(new Vector3(0, -0.03, i < 5 ? 0 : -0.02)))
    carrier.slice(1).forEach((end, i) => addBar({ spot, from: [u, carrier[i].y, carrier[i].z], to: [u, end.y, end.z], across: [1, 0, 0], wide: 0.05, thick: 0.014, colour: iron }))
    const arch = Array.from({ length: 11 }, (_, i): Point3 => [u, Math.sin((i / 10) * Math.PI) * 0.37, Math.cos((i / 10) * Math.PI) * 0.29])
    arch.slice(1).forEach((end, i) => addBar({ spot, from: arch[i], to: end, across: [1, 0, 0], wide: 0.055, thick: 0.03, colour: iron }))
  }
}

/** Post for street name plates, whose pictures come from scripts/german_boards.py; design 1 is a short arm at a wall, design 2 the thicker pole of a finger post, see scripts/finger_posts.py */
function addNamePost({ spot, design }: { spot: Spot; design: number }) {
  if (design === 1) return spot.box({ material: 'metal', min: [-0.02, 2.62, -0.03], max: [0.02, 2.92, 0.03], colour: zinc })
  if (design === 2) return spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.05], [2.2, 0.05], [2.21, 0.038], [3.46, 0.038], [3.475, 0.03], [3.48, 0.002]], sides: 14, colour: zinc })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.03], [2.96, 0.03], [2.975, 0.034], [3, 0.002]], sides: 10, colour: zinc })
  for (const y of [2.55, 2.68, 2.79, 2.92]) spot.turned({ material: 'metal', at: [0, 0], profile: [[y - 0.012, 0.036], [y + 0.012, 0.036]], sides: 10, colour: zinc })
}

/** Design 0 is cast iron with a ball, 1 a stone post, 2 a slim dark post with a white band */
function addBollard({ spot, design }: { spot: Spot; design: number }) {
  if (design === 1) return spot.turned({ material: 'plinth', at: [0, 0], profile: [[-0.1, 0.19], [0.08, 0.19], [0.62, 0.155], [0.68, 0.13], [0.72, 0.08], [0.735, 0.005]], sides: 14, colour: paleStone })
  if (design === 2) {
    spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.048], [0.94, 0.048], [0.955, 0.04], [0.957, 0.002]], sides: 14, colour: glaze })
    return spot.turned({ material: 'metal', at: [0, 0], profile: [[0.77, 0.0495], [0.85, 0.0495]], sides: 14, colour: enamel })
  }
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.11], [0.05, 0.11], [0.08, 0.085], [0.2, 0.08], [0.22, 0.092], [0.25, 0.092], [0.27, 0.062], [0.72, 0.05], [0.74, 0.07], [0.78, 0.07], [0.8, 0.035]], sides: 12, colour: iron })
  spot.round({ material: 'metal', profile: Array.from({ length: 7 }, (_, i): [number, number] => [0.86 - Math.cos((i / 6) * Math.PI) * 0.068, Math.max(Math.sin((i / 6) * Math.PI) * 0.068, 0.002)]), sides: 12, colour: iron })
}

/** Square cast-iron grate of flat bars around a trunk, a finger above the paving */
function addTreeGrate({ spot }: { spot: Spot }) {
  const [half, hole, low, high] = [0.75, 0.26, 0.012, 0.03]
  spot.quad({ material: 'metal', corners: [[-half, low, half], [half, low, half], [half, low, -half], [-half, low, -half]], colour: soil })
  for (const side of [-1, 1]) {
    spot.box({ material: 'metal', min: [Math.min(side * half, side * (half - 0.05)), low - 0.1, -half], max: [Math.max(side * half, side * (half - 0.05)), high, half], colour: iron })
    spot.box({ material: 'metal', min: [-half + 0.05, low - 0.1, Math.min(side * half, side * (half - 0.05))], max: [half - 0.05, high, Math.max(side * half, side * (half - 0.05))], colour: iron })
  }
  for (let quarter = 0; quarter < 4; quarter++) for (let i = 0; i < grateBars; i++) {
    const share = ((i + 0.5) / grateBars) * 2 - 1
    const angle = (quarter + share / 2) * (Math.PI / 2)
    const reach = (half - 0.05) / Math.max(Math.abs(Math.sin(angle)), Math.abs(Math.cos(angle)))
    addFlat({ spot, from: [Math.sin(angle) * hole, Math.cos(angle) * hole], to: [Math.sin(angle) * reach, Math.cos(angle) * reach], wide: 0.026, y: high - 0.004 })
  }
  for (const radius of [hole, 0.47, 0.68]) for (let i = 0; i < 24; i++) {
    const [a, b] = [i, i + 1].map((k): [number, number] => [Math.sin((k / 24) * Math.PI * 2) * radius, Math.cos((k / 24) * Math.PI * 2) * radius])
    addFlat({ spot, from: a, to: b, wide: 0.032, y: high - 0.002 })
  }
}

function addFlat({ spot, from: [a, b], to: [c, d], wide, y }: { spot: Spot; from: [number, number]; to: [number, number]; wide: number; y: number }) {
  const length = Math.hypot(c - a, d - b)
  const [s, t] = [((d - b) / length) * wide * 0.5, (-(c - a) / length) * wide * 0.5]
  spot.quad({ material: 'metal', corners: [[a - s, y, b - t], [a + s, y, b + t], [c + s, y, d + t], [c - s, y, d - t]], colour: iron })
}

/** Advertising column: a pasted drum on a stone foot under a zinc hat with a ball */
function addLitfassColumn({ spot, design }: { spot: Spot; design: number }) {
  spot.turned({ material: 'plinth', at: [0, 0], profile: [[-0.2, 0.72], [0.12, 0.72], [0.16, 0.69], [0.42, 0.67], [0.46, 0.62]], sides: 28, colour: paleStone })
  spot.turned({ material: 'plaster', at: [0, 0], profile: [[0.46, 0.605], [2.92, 0.605]], sides: 28, colour: paste })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[2.9, 0.62], [2.96, 0.68], [3.02, 0.76], [3.1, 0.78], [3.14, 0.74], [3.3, 0.6], [3.48, 0.38], [3.6, 0.2], [3.68, 0.11], [3.74, 0.12], [3.78, 0.05]], sides: 28, colour: greenIron })
  spot.round({ material: 'metal', profile: Array.from({ length: 7 }, (_, i): [number, number] => [3.86 - Math.cos((i / 6) * Math.PI) * 0.09, Math.max(Math.sin((i / 6) * Math.PI) * 0.09, 0.002)]), sides: 12, colour: greenIron })
  for (const [row, low] of [0.52, 1.72].entries()) for (let i = 0; i < 5; i++) {
    const [turn, size] = [((i + row * 0.4) / 5) * Math.PI * 2, 0.82 + ((i * 7 + row * 3 + design) % 4) * 0.045]
    addBill({ spot, bill: (i + row * 2 + design) % billsOnColumn, y: [low + ((i + row) % 3) * 0.015, low + 1.14], from: turn, angle: ((Math.PI * 2) / 5) * size })
  }
}

/** A pasted poster bent around the column */
function addBill({ spot, bill, y: [y0, y1], from, angle }: { spot: Spot; bill: number; y: [number, number]; from: number; angle: number }) {
  const [left, low, right, high] = billPlaces(bill)
  const pieces = 6
  for (let i = 0; i < pieces; i++) {
    const [p, q] = [i, i + 1].map((k): [number, number] => [Math.sin(from + (angle * k) / pieces) * 0.612, Math.cos(from + (angle * k) / pieces) * 0.612])
    const [u0, u1] = [i, i + 1].map((k) => left + ((right - left) * k) / pieces)
    spot.quad({ material: 'bill', corners: [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], uv: [u0, low, u1, high], colour: paper })
  }
}

/** Design 0 is a drum of punched metal in a tall hoop under a small dome, as in Weimar; 1 hangs on a post */
function addPostBin({ spot, design }: { spot: Spot; design: number }) {
  if (design === 0) return addHoopBin(spot)
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.035], [1.12, 0.035], [1.14, 0.002]], sides: 8, colour: iron })
  spot.turned({ material: 'metal', at: [0, 0.23], profile: [[0.3, 0.002], [0.305, 0.17], [0.33, 0.19], [0.84, 0.19], [0.86, 0.2], [0.89, 0.2], [0.89, 0.175], [0.6, 0.17], [0.6, 0.002]], sides: 16, colour: glaze })
  spot.turned({ material: 'metal', at: [0, 0.23], profile: [[1.04, 0.2], [1.06, 0.205], [1.1, 0.14], [1.12, 0.002]], sides: 16, colour: glaze })
  for (const u of [-0.185, 0.185]) spot.box({ material: 'metal', min: [u - 0.012, 0.85, 0.2], max: [u + 0.012, 1.05, 0.26], colour: glaze })
}

function addHoopBin(spot: Spot) {
  const bend = Array.from({ length: 9 }, (_, i): Point3 => [-Math.cos((i / 8) * Math.PI) * 0.22, 0.95 + Math.sin((i / 8) * Math.PI) * 0.22, 0])
  spot.tube({ material: 'metal', path: [[-0.22, -0.1, 0], ...bend, [0.22, -0.1, 0]], radii: Array.from({ length: 11 }, () => 0.019), sides: 8, colour: glaze })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0.12, 0.002], [0.121, 0.185], [0.14, 0.192], [0.17, 0.192], [0.172, 0.186], [0.8, 0.186], [0.802, 0.196], [0.84, 0.196], [0.842, 0.178], [0.6, 0.176], [0.601, 0.002]], sides: 20, colour: glaze })
  // rows of holes read as darker dots from near
  for (let row = 0; row < 14; row++) for (let i = 0; i < 26; i++) {
    const [turn, y] = [((i + (row % 2) / 2) / 26) * Math.PI * 2, 0.21 + row * 0.041]
    const [s, c] = [Math.sin(turn), Math.cos(turn)]
    const [u, w] = [s * 0.1875, c * 0.1875]
    spot.quad({ material: 'metal', corners: [[u - c * 0.008, y, w + s * 0.008], [u, y - 0.008, w], [u + c * 0.008, y, w - s * 0.008], [u, y + 0.008, w]], colour: hole })
  }
  spot.round({ material: 'metal', profile: Array.from({ length: 6 }, (_, i): [number, number] => [0.95 + Math.sin((i / 5) * (Math.PI / 2)) * 0.16, Math.max(Math.cos((i / 5) * (Math.PI / 2)) * 0.2, 0.002)]), sides: 18, colour: glaze })
}

/** Folding board on the pavement with a menu on both sides; design picks the menu */
function addMenuBoard({ spot, design }: { spot: Spot; design: number }) {
  const uv = billPlaces(billsOnColumn + (design % 2))
  for (const side of [1, -1]) {
    const [foot, head] = [side * 0.27, side * 0.02]
    for (const u of [-0.31, 0.31]) addBar({ spot, from: [u, 0, foot], to: [u, 1.12, head], across: [1, 0, 0], wide: 0.045, thick: 0.03, colour: wood })
    for (const y of [0.17, 1.09]) addBar({ spot, from: [-0.31, y, leanAt({ foot, head, y })], to: [0.31, y, leanAt({ foot, head, y })], across: [0, 1, 0], wide: 0.05, thick: 0.032, colour: wood })
    const [low, high] = [0.19, 1.07].map((y) => ({ y, w: leanAt({ foot, head, y }) + side * 0.004 }))
    spot.quad({ material: 'bill', corners: [[-0.29 * side, low.y, low.w], [0.29 * side, low.y, low.w], [0.29 * side, high.y, high.w], [-0.29 * side, high.y, high.w]], uv, colour: paper })
  }
  for (const u of [-0.3, 0.3]) spot.tube({ material: 'metal', path: [[u, 0.4, 0.17], [u, 0.4, -0.17]], radii: [0.005, 0.005], sides: 4, colour: zinc })
}

function leanAt({ foot, head, y }: { foot: number; head: number; y: number }) {
  return foot + ((head - foot) * y) / 1.12
}
