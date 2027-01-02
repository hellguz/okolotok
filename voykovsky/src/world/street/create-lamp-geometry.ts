import { Color, CubicBezierCurve3, MathUtils, Vector3 } from 'three/webgpu'
import { MeshBuilder } from '../../geometry/mesh-builder'
import type { LampKind } from '../area'
import { drawHistoricLantern } from './draw-historic-lantern'
import { drawMoscowLamp } from './draw-moscow-lamp'
import { lampArms } from './find-lamp-heads'

const right = new Vector3(1, 0, 0)
const out = new Vector3(0, 0, 1)
const origin = new Vector3()
const steel = new Color('#a9adae')
const dark = new Color('#3d4244')
const black = new Color('#1d2022')
const glass = new Color('#dfe3e4')
const shade = new Color('#e9eae6')
/** Straight pieces that the bend of an arm is made of */
const bendPieces = 7
const armSides = 6

/** Lamp with its arm towards +z; heights are estimated from photos */
export function createLampGeometry(kind: LampKind) {
  const builder = new MeshBuilder()
  draw[kind](builder)
  return builder.build()
}

const draw: Record<LampKind, (builder: MeshBuilder) => void> = { triple: drawTriple, double: drawDouble, twin: drawTwin, single: drawSingle, bell: drawBell, bent: drawBent, slim: drawSlim, historic: (builder) => drawHistoricLantern({ builder, isOnWall: false }), 'historic-wall': (builder) => drawHistoricLantern({ builder, isOnWall: true }), 'iron-bells': (builder) => drawMoscowLamp({ builder, isTall: true }), 'iron-pair': (builder) => drawMoscowLamp({ builder, isTall: false }) }

/** Avenue mast of photo 2567070303730619: a forked arm over the main road and one arm over the side road */
function drawTriple(builder: MeshBuilder) {
  addMast({ builder, height: 10.8, foot: 0.13, top: 0.065 })
  for (const end of lampArms.triple) addArm({ builder, from: 10.6, end })
  builder.tube({ path: [new Vector3(-0.13, 11.97, 1.2), new Vector3(0.14, 11.5, 1.05)], radii: [0.02, 0.02], sides: 5, colour: steel })
}

function drawDouble(builder: MeshBuilder) {
  addMast({ builder, height: 10, foot: 0.13, top: 0.065 })
  for (const end of lampArms.double) addArm({ builder, from: 9.8, end })
}

/** One arm over the road and one over the footway, photo 867794307169617 */
function drawTwin(builder: MeshBuilder) {
  addMast({ builder, height: 10, foot: 0.13, top: 0.065 })
  for (const end of lampArms.twin) addArm({ builder, from: 9.8, end })
}

/** Single arm on a mast with a wide foot, photo 375466690972292 */
function drawSingle(builder: MeshBuilder) {
  builder.tube({ path: [new Vector3(0, -0.3, 0), new Vector3(0, 1.15, 0), new Vector3(0, 1.3, 0)], radii: [0.19, 0.19, 0.09], sides: 10, colour: steel })
  addMast({ builder, height: 8.2, foot: 0.09, top: 0.055 })
  for (const end of lampArms.single) addArm({ builder, from: 8.1, end })
}

function addMast({ builder, height, foot, top }: { builder: MeshBuilder; height: number; foot: number; top: number }) {
  builder.tube({ path: [new Vector3(0, -0.3, 0), new Vector3(0, height, 0)], radii: [foot, top], colour: steel })
  builder.box({ origin, right, out, min: [-foot - 0.08, -0.3, -foot - 0.08], max: [foot + 0.08, 0.04, foot + 0.08], colour: dark })
}

/** Curved arm that ends in a flat head */
function addArm({ builder, from, end: [x, y, z] }: { builder: MeshBuilder; from: number; end: number[] }) {
  const [foot, rising, levelling, tip] = [[0, 0], [0.02, 0.55], [0.45, 1], [1, 1]].map(([reach, rise]) => new Vector3(x * reach, from + (y - from) * rise, z * reach))
  const bend = new CubicBezierCurve3(foot, rising, levelling, tip)
  const side = new Vector3(z, 0, -x).normalize()
  const points = Array.from({ length: bendPieces + 1 }, (_, i) => createRing({ bend, side, share: i / bendPieces }))
  builder.grid({ points, colour: steel, isClosed: true })
  const head = new Vector3(x, y, z)
  const along = new Vector3(x * 0.4, 0, z).normalize()
  const across = new Vector3(along.z, 0, -along.x)
  builder.box({ origin: head, right: across, out: along, min: [-0.15, -0.05, -0.1], max: [0.15, 0.06, 0.6], colour: dark })
  builder.box({ origin: head, right: across, out: along, min: [-0.11, -0.07, 0.02], max: [0.11, -0.05, 0.55], colour: glass })
}

/** Points around an arm, which gets thinner towards its head */
function createRing({ bend, side, share }: { bend: CubicBezierCurve3; side: Vector3; share: number }) {
  const middle = bend.getPoint(share)
  const other = bend.getTangent(share).cross(side)
  const radius = MathUtils.lerp(0.055, 0.035, share)
  return Array.from({ length: armSides }, (_, k) => {
    const turn = (k / armSides) * Math.PI * 2
    return middle.clone().addScaledVector(side, Math.cos(turn) * radius).addScaledVector(other, Math.sin(turn) * radius)
  })
}

/** Park lamp of photo 155426241: a dark post with a hanging bell */
function drawBell(builder: MeshBuilder) {
  builder.tube({ path: [new Vector3(0, -0.2, 0), new Vector3(0, 0.75, 0), new Vector3(0, 0.85, 0), new Vector3(0, 4.35, 0), new Vector3(0, 4.6, 0)], radii: [0.1, 0.09, 0.05, 0.04, 0.005], sides: 10, colour: black })
  const hook = [[3.7, 0], [4.15, 0.16], [4.3, 0.4], [4.18, 0.62], [4.05, 0.66]].map(([y, z]) => new Vector3(0, y, z))
  builder.tube({ path: hook, radii: [0.028, 0.026, 0.024, 0.022, 0.022], sides: 6, colour: black })
  builder.tube({ path: [[4.06, 0.05], [3.96, 0.09], [3.86, 0.13], [3.78, 0.3], [3.75, 0.3]].map(([y]) => new Vector3(0, y, 0.66)), radii: [0.05, 0.09, 0.13, 0.27, 0.28], sides: 14, colour: black })
  builder.tube({ path: [new Vector3(0, 3.79, 0.66), new Vector3(0, 3.7, 0.66), new Vector3(0, 3.62, 0.66)], radii: [0.2, 0.16, 0.01], sides: 12, colour: shade })
}

/** Square post whose top bends over the path, photo 145738584237626 */
function drawBent(builder: MeshBuilder) {
  builder.tube({ path: [[-0.2, 0], [3.9, 0], [4.3, 0.16], [4.52, 0.5], [4.6, 1.05]].map(([y, z]) => new Vector3(0, y, z)), radii: [0.08, 0.08, 0.08, 0.075, 0.07], sides: 4, colour: steel })
  builder.box({ origin, right, out, min: [-0.045, 4.49, 0.55], max: [0.045, 4.53, 1.02], colour: glass })
}

function drawSlim(builder: MeshBuilder) {
  builder.tube({ path: [new Vector3(0, -0.2, 0), new Vector3(0, 4.55, 0)], radii: [0.06, 0.04], colour: steel })
  builder.box({ origin, right, out, min: [-0.12, 4.52, -0.08], max: [0.12, 4.58, 0.5], colour: dark })
  builder.box({ origin, right, out, min: [-0.09, 4.505, 0.08], max: [0.09, 4.52, 0.46], colour: glass })
}
