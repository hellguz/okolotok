import { Color, Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import { lanternShape } from './lantern-shape'

const up = new Vector3(0, 1, 0)
const paint = new Color('#777d80')
const dark = new Color('#33383b')
const copper = new Color('#6f9c87')
const verdigris = new Color('#3f5f55')
const milk = new Color('#ecebe6')
const { reach, ring, low, wallReach, wallRing, wallLow } = lanternShape
const ringRadius = 0.235

interface Frame { builder: MeshBuilder; origin: Vector3; right: Vector3; out: Vector3 }

/** Round milk glass under a copper dome, four on a post with an eight-sided foot or one on a bracket at the wall */
export function drawHistoricLantern({ builder, isOnWall }: { builder: MeshBuilder; isOnWall: boolean }) {
  if (isOnWall) return drawWallLantern(builder)
  drawPost(builder)
  for (let quarter = 0; quarter < 4; quarter++) {
    const frame = createFrame({ builder, turn: (quarter * Math.PI) / 2 })
    // two opposite arms carry their loop below, the other two above
    addBracket({ frame, from: 0.04, to: reach, y: ring, loop: quarter % 2 ? 0.33 : -0.29 })
    addLantern({ frame, reach, y: ring, glass: ring - low })
  }
}

function drawWallLantern(builder: MeshBuilder) {
  const frame = createFrame({ builder, turn: 0 })
  builder.box({ ...frame, min: [-0.06, wallRing - 0.36, 0], max: [0.06, wallRing + 0.08, 0.02], colour: dark })
  addBracket({ frame, from: 0, to: wallReach, y: wallRing, loop: -0.29 })
  addLantern({ frame, reach: wallReach, y: wallRing, glass: wallRing - wallLow })
}

function drawPost(builder: MeshBuilder) {
  turned({ builder, sides: 8, profile: [[-0.3, 0.315], [0.36, 0.305], [0.43, 0.26], [0.98, 0.252], [1.19, 0.135], [1.2, 0.13], [1.24, 0.12]] })
  // the door to the fuses
  builder.box({ ...createFrame({ builder, turn: Math.PI / 8 }), min: [-0.055, 0.5, 0.21], max: [0.055, 0.93, 0.244], colour: paint })
  turned({ builder, sides: 14, profile: [[1.2, 0.115], [1.28, 0.115], [1.3, 0.095], [1.5, 0.093], [1.51, 0.12], [1.57, 0.12], [1.575, 0.1], [1.62, 0.12], [1.66, 0.12], [1.67, 0.082], [2.72, 0.076], [2.73, 0.092], [2.77, 0.092], [2.78, 0.074], [2.93, 0.074], [2.94, 0.092], [2.99, 0.092], [3.03, 0.056], [4.72, 0.05], [4.78, 0.035], [4.86, 0.03]] })
  ball({ builder, middle: new Vector3(0, 4.95, 0), radius: 0.115 })
}

/** Flat bar that runs through the ring, with a square loop that hangs below it or stands on it */
function addBracket({ frame, from, to, y, loop }: { frame: Frame; from: number; to: number; y: number; loop: number }) {
  const [near, far] = [from + 0.1, to - ringRadius - 0.04]
  const edge = y + loop
  frame.builder.box({ ...frame, min: [-0.02, y - 0.03, from], max: [0.02, y + 0.03, to - ringRadius + 0.02], colour: dark })
  frame.builder.box({ ...frame, min: [-0.02, y - 0.03, to + ringRadius - 0.02], max: [0.02, y + 0.03, to + ringRadius + 0.05], colour: dark })
  frame.builder.box({ ...frame, min: [-0.014, edge - 0.014, from], max: [0.014, edge + 0.014, far + 0.014], colour: dark })
  for (const out of [near, far]) frame.builder.box({ ...frame, min: [-0.014, Math.min(y, edge), out - 0.014], max: [0.014, Math.max(y, edge), out + 0.014], colour: dark })
}

function addLantern({ frame, reach: out, y, glass }: { frame: Frame; reach: number; y: number; glass: number }) {
  const { builder } = frame
  const middle = new Vector3().addScaledVector(frame.out, out)
  const bottom = y - glass
  turned({ builder, middle, sides: 16, colour: milk, profile: [[bottom + 0.05, 0.002], [bottom + 0.051, 0.138], [y - 0.05, 0.138]] })
  turned({ builder, middle, sides: 16, colour: verdigris, profile: [[bottom, 0.125], [bottom + 0.003, 0.147], [bottom + 0.048, 0.147], [bottom + 0.052, 0.138]] })
  // neck and flat rim under the dome
  turned({ builder, middle, sides: 16, colour: verdigris, profile: [[y - 0.06, 0.138], [y - 0.057, 0.15], [y - 0.01, 0.15], [y, 0.188], [y + 0.035, 0.188]] })
  // the ring stands clear of the lantern
  turned({ builder, middle, sides: 20, colour: dark, profile: [[y - 0.026, ringRadius - 0.045], [y - 0.025, ringRadius], [y + 0.025, ringRadius], [y + 0.026, ringRadius - 0.045]] })
  const rise = Array.from({ length: 6 }, (_, i) => (i / 5) * (Math.PI / 2))
  builder.grid({ points: rise.map((turn) => circle({ middle, y: y + 0.035 + Math.sin(turn) * 0.16, radius: Math.max(Math.cos(turn) * 0.185, 0.002) })), colour: copper, isClosed: true })
  // the hoop stands along the arm
  const hoop = Array.from({ length: 11 }, (_, i) => (i / 10) * Math.PI)
  builder.tube({ path: hoop.map((turn) => middle.clone().addScaledVector(frame.out, Math.cos(turn) * (ringRadius - 0.012)).setY(y + Math.sin(turn) * 0.255)), radii: hoop.map(() => 0.017), sides: 4, colour: dark })
  ball({ builder, middle: middle.clone().setY(y + 0.295), radius: 0.034 })
}

function createFrame({ builder, turn }: { builder: MeshBuilder; turn: number }): Frame {
  return { builder, origin: new Vector3(), right: new Vector3(1, 0, 0).applyAxisAngle(up, turn), out: new Vector3(0, 0, 1).applyAxisAngle(up, turn) }
}

/** Upright turned shape as pairs of height and radius */
function turned({ builder, middle = new Vector3(), sides, profile, colour = paint }: { builder: MeshBuilder; middle?: Vector3; sides: number; profile: [number, number][]; colour?: Color }) {
  builder.tube({ path: profile.map(([y]) => middle.clone().setY(y)), radii: profile.map(([, radius]) => radius), sides, colour })
}

function ball({ builder, middle, radius }: { builder: MeshBuilder; middle: Vector3; radius: number }) {
  const turns = Array.from({ length: 7 }, (_, i) => (i / 6) * Math.PI)
  builder.grid({ points: turns.map((turn) => circle({ middle, y: middle.y - Math.cos(turn) * radius, radius: Math.max(Math.sin(turn) * radius, 0.001) })), colour: dark, isClosed: true })
}

function circle({ middle, y, radius }: { middle: Vector3; y: number; radius: number }) {
  return Array.from({ length: 12 }, (_, k) => new Vector3(middle.x + Math.sin((k / 12) * Math.PI * 2) * radius, y, middle.z + Math.cos((k / 12) * Math.PI * 2) * radius))
}
