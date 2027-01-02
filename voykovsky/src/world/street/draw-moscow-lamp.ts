import { Color, Vector3 } from 'three/webgpu'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import { moscowLampShape } from './moscow-lamp-shape'

const iron = new Color('#1f2a2a')
const milk = new Color('#e6e6e0')
const { bell, pair } = moscowLampShape
const sides = [-1, 1]

/** Black-green iron lamp: two hanging bells on a tall post along a street, or two six-sided lanterns on a low one in a street for walkers; the arms lie along x */
export function drawMoscowLamp({ builder, isTall }: { builder: MeshBuilder; isTall: boolean }) {
  if (isTall) return drawStreetLamp(builder)
  drawWalkersLamp(builder)
}

/** Photos 1032763914206805 and 489031275553820 */
function drawStreetLamp(builder: MeshBuilder) {
  turned({ builder, sides: 16, profile: [[-0.3, 0.215], [0.06, 0.215], [0.07, 0.2], [0.33, 0.2], [0.34, 0.225], [0.38, 0.225], [0.4, 0.19], [0.52, 0.175], [0.56, 0.21], [0.62, 0.225], [0.68, 0.21], [0.72, 0.17], [0.78, 0.185], [0.84, 0.16]] })
  turned({ builder, sides: 8, profile: [[0.84, 0.158], [2.1, 0.118], [2.14, 0.112]] })
  turned({ builder, sides: 16, profile: [[2.1, 0.125], [2.12, 0.15], [2.17, 0.15], [2.19, 0.12], [2.3, 0.11], [2.36, 0.16], [2.44, 0.165], [2.47, 0.12], [2.56, 0.085], [2.6, 0.1], [2.64, 0.075]] })
  turned({ builder, sides: 10, profile: [[2.64, 0.066], [4.62, 0.058], [4.63, 0.08], [4.7, 0.08], [4.71, 0.056], [7.05, 0.046], [7.06, 0.066], [7.12, 0.066], [7.13, 0.045], [8.2, 0.04], [8.22, 0.07], [8.3, 0.07], [8.34, 0.03], [8.5, 0.035], [8.72, 0.004]] })
  for (const side of sides) {
    builder.box({ ...axes, origin: new Vector3(side * bell.reach / 2, 8.14, 0), min: [-bell.reach / 2 - 0.03, -0.022, -0.02], max: [bell.reach / 2 + 0.03, 0.022, 0.02], colour: iron })
    // the brace under the arm is a quarter of a ring
    builder.tube({ path: arc({ count: 6, from: 0, to: 90 }).map(({ along, rise }) => new Vector3(side * (0.04 + (1 - along) * 0.4), 7.72 + rise * 0.4, 0)), radii: Array(7).fill(0.015), sides: 5, colour: iron })
    drawBell({ builder, middle: new Vector3(side * bell.reach, 0, 0) })
  }
}

function drawBell({ builder, middle }: { builder: MeshBuilder; middle: Vector3 }) {
  const { low } = bell
  turned({ builder, middle, sides: 8, profile: [[low + 0.62, 0.016], [low + 1.02, 0.016]] })
  turned({ builder, middle, sides: 8, profile: [[low + 1.05, 0.03], [low + 1.1, 0.03], [low + 1.16, 0.003]] })
  turned({ builder, middle, sides: 16, profile: [[low + 0.2, 0.28], [low + 0.215, 0.29], [low + 0.235, 0.28], [low + 0.29, 0.17], [low + 0.3, 0.145], [low + 0.48, 0.14], [low + 0.49, 0.16], [low + 0.53, 0.155], [low + 0.6, 0.07], [low + 0.64, 0.02]] })
  turned({ builder, middle, sides: 16, profile: [[low + 0.215, 0.15], [low + 0.2, 0.28]] })
  turned({ builder, middle, sides: 14, colour: milk, profile: [[low, 0.004], [low + 0.015, 0.06], [low + 0.06, 0.115], [low + 0.13, 0.145], [low + 0.22, 0.15]] })
}

/** Photos 200621635210167 and 516797109495403 */
function drawWalkersLamp(builder: MeshBuilder) {
  builder.box({ ...axes, origin: new Vector3(), min: [-0.2, -0.3, -0.2], max: [0.2, 0.1, 0.2], colour: iron })
  turned({ builder, sides: 8, profile: [[0.1, 0.175], [0.16, 0.175], [0.2, 0.14], [0.62, 0.125], [0.64, 0.15], [0.7, 0.15], [0.74, 0.1]] })
  turned({ builder, sides: 12, profile: [[0.74, 0.085], [1.9, 0.066], [1.92, 0.09], [1.98, 0.09], [2, 0.065], [2.1, 0.095], [2.14, 0.1], [2.16, 0.05], [3.5, 0.04], [3.52, 0.062], [3.58, 0.062], [3.6, 0.036], [4.1, 0.03], [4.12, 0.05], [4.18, 0.045], [4.36, 0.004]] })
  for (const side of sides) {
    const bend = arc({ count: 8, from: 0, to: 90 })
    builder.tube({ path: bend.map(({ along, rise }) => new Vector3(side * (0.03 + rise * (pair.reach - 0.03)), 3.56 + (1 - along) * (pair.low - 3.6), 0)), radii: bend.map(() => 0.02), sides: 6, colour: iron })
    drawLantern({ builder, middle: new Vector3(side * pair.reach, 0, 0) })
  }
}

function drawLantern({ builder, middle }: { builder: MeshBuilder; middle: Vector3 }) {
  const { low } = pair
  turned({ builder, middle, sides: 6, profile: [[low - 0.1, 0.01], [low - 0.06, 0.04], [low - 0.03, 0.03], [low, 0.085], [low + 0.02, 0.085]] })
  turned({ builder, middle, sides: 6, colour: milk, profile: [[low + 0.02, 0.078], [low + 0.36, 0.145]] })
  turned({ builder, middle, sides: 6, profile: [[low + 0.355, 0.15], [low + 0.36, 0.18], [low + 0.385, 0.18], [low + 0.48, 0.075], [low + 0.54, 0.065], [low + 0.56, 0.02], [low + 0.62, 0.025], [low + 0.68, 0.003]] })
  for (let corner = 0; corner < 6; corner++) {
    const spot = new Vector3(Math.cos((corner / 6) * Math.PI * 2), 0, Math.sin((corner / 6) * Math.PI * 2))
    builder.tube({ path: [[low + 0.02, 0.081], [low + 0.36, 0.149]].map(([y, radius]) => middle.clone().addScaledVector(spot, radius).setY(y)), radii: [0.009, 0.009], sides: 4, colour: iron })
  }
}

const axes = { right: new Vector3(1, 0, 0), out: new Vector3(0, 0, 1) }

/** Spots on a circle with a radius of one */
function arc({ count, from, to }: { count: number; from: number; to: number }) {
  return Array.from({ length: count + 1 }, (_, i) => ((from + ((to - from) * i) / count) * Math.PI) / 180).map((turn) => ({ along: Math.cos(turn), rise: Math.sin(turn) }))
}

/** Upright turned shape as pairs of height and radius */
function turned({ builder, middle = new Vector3(), sides, profile, colour = iron }: { builder: MeshBuilder; middle?: Vector3; sides: number; profile: [number, number][]; colour?: Color }) {
  builder.tube({ path: profile.map(([y]) => middle.clone().setY(y)), radii: profile.map(([, radius]) => radius), sides, colour })
}
