import { Vector3 } from 'three/webgpu'
import { addTramSeat, type SeatLook } from './add-tram-seat'
import { findBone } from './find-bone'
import { tatraShape } from './tatra-shape'
import type { TramKit } from './tram-kit'

type Quad = [Vector3, Vector3, Vector3, Vector3]
interface Spread { from: number; to: number; y: number; left: number; right: number }

const { floor, doors, heights, bogie } = tatraShape
const ends = { front: 6.25, rear: -6.35 }
const cabWall = 4.9
const ceiling = { low: 2.5, high: 2.64, edge: 1.17, bend: 0.78 }
const [up, down] = [new Vector3(0, 1, 0), new Vector3(0, -1, 0)]
const look: SeatLook = { cushion: 'seatBlue', shell: 'seatGrey', handle: 'seatBow', isShell: true }
const seatPitch = 0.76
const cabParts = [{ low: floor, high: 1.62, from: -1, to: 0.05 }, { low: 2.4, high: 2.62, from: -1, to: 0.62 }, { low: 1.62, high: 2.4, from: -1, to: -0.93 }, { low: 1.62, high: 2.4, from: -0.42, to: -0.34 }, { low: 1.62, high: 2.4, from: -0.02, to: 0.05 }, { low: floor, high: 1.35, from: 0.05, to: 0.62 }, { low: 1.35, high: 2.4, from: 0.55, to: 0.62 }]

/** Floor, ceiling with its lamps, single seats, red rails and the cab */
export function addTatraInside({ kit }: { kit: TramKit }) {
  const { parts, glass, bones, isNear } = kit
  const bone = findBone({ bones, name: 'body' })
  parts.use({ bone, paint: 'floorGrey' })
  glass.use({ bone })
  parts.flat({ corners: level({ from: ends.rear, to: ends.front, y: floor, left: -1.17, right: 0.72 }), normal: up })
  const edges = [ends.rear + 0.3, ...doors.flatMap(({ from, to }) => [from, to]).sort((a, b) => a - b), ends.front - 0.1]
  for (let i = 0; i < edges.length; i += 2) if (edges[i + 1] > edges[i]) parts.flat({ corners: level({ from: edges[i], to: edges[i + 1], y: floor, left: 0.72, right: 1.17 }), normal: up })
  addCeiling(kit)
  addUnderside(kit)
  addCab(kit)
  if (!isNear) return
  addSeats(kit)
  addRails(kit)
}

function level({ from, to, y, left, right }: Spread): Quad {
  return [new Vector3(from, y, left), new Vector3(to, y, left), new Vector3(to, y, right), new Vector3(from, y, right)]
}

function addCeiling({ parts, isNear }: TramKit) {
  const { low, high, edge, bend } = ceiling
  parts.use({ paint: 'ceiling' })
  parts.flat({ corners: level({ from: ends.rear, to: ends.front, y: high, left: -bend, right: bend }), normal: down })
  for (const side of [1, -1]) {
    const corners: Quad = [new Vector3(ends.rear, high, side * bend), new Vector3(ends.front, high, side * bend), new Vector3(ends.front, low, side * edge), new Vector3(ends.rear, low, side * edge)]
    parts.flat({ corners, normal: new Vector3(0, -(edge - bend), -side * (high - low)).normalize() })
  }
  parts.use({ paint: 'lampWarm' })
  if (!isNear) {
    for (const z of [-0.6, 0.6]) parts.flat({ corners: level({ from: -5.8, to: 4.7, y: high - 0.012, left: z - 0.03, right: z + 0.03 }), normal: down })
    return
  }
  for (const side of [1, -1]) for (let i = 0; i < 9; i++) parts.box({ min: [-5.75 + i * 1.18, high - 0.035, side * 0.6 - 0.055], max: [-5.05 + i * 1.18, high - 0.005, side * 0.6 + 0.055] })
}

/** Dark frame under the floor, so that nobody looks through the wheel openings, and the boxes between the bogies */
function addUnderside({ parts }: TramKit) {
  parts.use({ paint: 'under' })
  parts.box({ min: [-6.3, 0.76, -1.15], max: [6.3, floor - 0.02, 0.71] })
  parts.box({ min: [-4.35, 0.76, 0.71], max: [-1, floor - 0.02, 1.15] })
  parts.box({ min: [0.42, 0.76, 0.71], max: [4.95, floor - 0.02, 1.15] })
  parts.box({ min: [-1.75, 0.38, -1.08], max: [1.75, 0.77, 0.68] })
  for (const x of [bogie, -bogie]) for (const side of [1, -1]) parts.box({ min: [x - 1.5, 0.7, side > 0 ? 1.1 : -1.18], max: [x + 1.5, 0.8, side > 0 ? 1.18 : -1.1] })
}

/** Wall behind the driver with panes, desk, driver's seat */
function addCab({ parts, glass, isNear }: TramKit) {
  parts.use({ paint: 'cabYellow' })
  for (const { low, high, from, to } of cabParts) parts.box({ min: [cabWall - 0.02, low, from * 1.17], max: [cabWall + 0.02, high, to * 1.17] })
  glass.flat({ corners: [new Vector3(cabWall, 1.35, -1.12), new Vector3(cabWall, 1.35, 0.7), new Vector3(cabWall, 2.4, 0.7), new Vector3(cabWall, 2.4, -1.12)], normal: new Vector3(1, 0, 0) })
  parts.box({ min: [6, floor, -1], max: [6.42, 1.56, 0.85], bevel: 0.04 })
  if (!isNear) return
  parts.use({ paint: 'cabInside' })
  parts.box({ min: [6.02, 1.56, -0.62], max: [6.22, 1.66, 0.3], bevel: 0.02 })
  parts.box({ min: [5.2, 1.3, -0.45], max: [5.65, 1.4, 0.05], bevel: 0.03 })
  parts.box({ min: [5.13, 1.36, -0.44], max: [5.23, 2.02, 0.04], bevel: 0.03 })
  parts.box({ min: [5.36, floor, -0.26], max: [5.48, 1.3, -0.14] })
}

/** One seat after the other along both sides, all looking ahead, none at the doors */
function addSeats({ parts }: TramKit) {
  for (const side of [1, -1]) for (let i = 0; i < 14; i++) {
    const x = -5.7 + i * seatPitch
    if (x > cabWall - 0.45) continue
    if (side > 0 && doors.some(({ from, to }) => x > from - 0.32 && x < to + 0.32)) continue
    addTramSeat({ parts, x, z: side * 0.86, seat: floor + 0.45, base: floor, facing: 1, look })
  }
}

/** Two long rails on hangers, posts beside the doors with ticket boxes */
function addRails({ parts }: TramKit) {
  parts.use({ paint: 'railRed' })
  for (const side of [1, -1]) {
    const z = side * 0.56
    parts.tube({ path: [new Vector3(-5.9, 2.56, z), new Vector3(-5.8, 2.24, z), new Vector3(4.6, 2.24, z), new Vector3(4.7, 2.56, z)], radius: 0.016, sides: 6 })
    for (let i = 0; i < 7; i++) for (const lean of [-0.08, 0.08]) parts.tube({ path: [new Vector3(-4.7 + i * 1.45, 2.24, z), new Vector3(-4.7 + i * 1.45 + lean, ceiling.high, z)], radius: 0.01, sides: 5 })
  }
  for (const { from, to } of doors) for (const x of [from - 0.06, to + 0.06]) {
    if (x > cabWall || x < ends.rear + 0.5) continue
    parts.use({ paint: 'railRed' })
    parts.tube({ path: [new Vector3(x, floor, 0.68), new Vector3(x, ceiling.high, 0.68)], radius: 0.017, sides: 7 })
    parts.tube({ path: [new Vector3(x, 1.75, 0.68), new Vector3(x, 1.75, 1.14)], radius: 0.014, sides: 6 })
    parts.use({ paint: 'wallYellow' })
    parts.box({ min: [x - 0.05, 1.98, 0.6], max: [x + 0.05, 2.2, 0.72], bevel: 0.015 })
  }
  parts.use({ paint: 'wallYellow' })
  parts.box({ min: [ends.rear - 0.15, floor, -0.95], max: [ends.rear + 0.12, heights.sill - 0.05, 0.95] })
}
