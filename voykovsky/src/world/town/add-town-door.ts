import { Color } from 'three/webgpu'
import type { Face } from '../../geometry/face'
import type { MeshBuilder } from '../../geometry/mesh-builder'
import { addEntranceLamp } from '../add-entrance-lamp'
import { addWindowUnit } from '../add-window-unit'
import { groundAt } from '../ground-at'
import { addMoulding } from './add-moulding'
import type { TownHole, TownJob } from './town-job'
import { traceHole } from './trace-hole'

const brass = new Color('#a08a55')
const stepColour = new Color('#918b80')
const zinc = new Color('#7f8587')
/** Height of a leaf; what is left above gets a fanlight */
const leafHeight = 2.15
const stepRise = 0.17
/** Shares of a leaf: upper edges of its panels from the foot */
const panels = [[0.07, 0.34], [0.41, 0.93]]

/** Panelled door with a fanlight, a surround and its steps */
export function addTownDoor({ job, hole, depth }: { job: TownJob; hole: TownHole; depth: number }) {
  const { face, layers, skins, colours: { door, trim, wall, frame }, town } = job
  const { rect: [u0, u1, y0, y1], seed } = hole
  const builder = layers[skins.timber]
  const head = y1 - y0 > leafHeight + 0.32 ? y0 + leafHeight : y1
  const count = u1 - u0 > 1.2 ? 2 : 1
  const width = (u1 - u0) / count
  for (let i = 0; i < count; i++) addLeaf({ builder, face, rect: [u0 + i * width, u0 + (i + 1) * width, y0, head], d: -depth, colour: door })
  if (head < y1) {
    face.box({ builder, min: [u0, head, -depth], max: [u1, head + 0.07, -depth + 0.08], colour: door })
    addWindowUnit({ layers, face, rect: [u0, u1, head + 0.07, y1], d: -depth, age: 'wood', room: 'stairs', seed, colour: town.style === 'modern' ? frame : door, cells: count > 1 ? [[0, 1 / 3, 0, 1], [1 / 3, 2 / 3, 0, 1], [2 / 3, 1, 0, 1]] : [[0, 0.5, 0, 1], [0.5, 1, 0, 1]] })
  }
  const knob = count > 1 ? (u0 + u1) / 2 + 0.07 : u1 - 0.1
  layers.metal.isFine = true
  face.box({ builder: layers.metal, min: [knob - 0.02, y0 + 0.95, -depth + 0.03], max: [knob + 0.02, y0 + 1.17, -depth + 0.055], colour: brass })
  face.box({ builder: layers.metal, min: [knob - 0.1, y0 + 1.04, -depth + 0.07], max: [knob + 0.01, y0 + 1.065, -depth + 0.095], colour: brass })
  layers.metal.isFine = false
  if (town.style !== 'modern') {
    addMoulding({ builder: layers.plaster, face, path: traceHole(hole), width: 0.19, depth: 0.06, colour: trim })
    addMoulding({ builder: layers.plaster, face, path: traceHole(hole), width: 0.05, depth: 0.085, from: 0.06, colour: trim })
  }
  addSteps({ job, u0: u0 - 0.2, u1: u1 + 0.2, floor: y0, depth })
  if (town.door.hasCanopy) addCanopy({ job, u0: u0 - 0.35, u1: u1 + 0.35, y: y1 + 0.2 })
  if (job.plan.kind !== 'plain') addEntranceLamp({ job, u: u1 + 0.42, y: y0 + 2.05, d: 0.03, floor: y0, depth: 0.3, wall })
}

/** Leaf with a small lower and a high upper panel, sunk between boards */
function addLeaf({ builder, face, rect: [u0, u1, y0, y1], d, colour }: { builder: MeshBuilder; face: Face; rect: number[]; d: number; colour: Color }) {
  const [front, edge, height] = [d + 0.045, 0.11, y1 - y0]
  face.panel({ builder, rect: [u0, u1, y0, y1], d, uv: [0, 0, u1 - u0, height], colour: colour.clone().multiplyScalar(0.72) })
  const rows = [y0, ...panels.flatMap(([a, b]) => [y0 + a * height, y0 + b * height]), y1]
  for (const [a, b] of [[u0 + 0.004, u0 + edge], [u1 - edge, u1 - 0.004]]) face.box({ builder, min: [a, y0 + 0.01, d], max: [b, y1, front], colour })
  for (let i = 0; i < rows.length; i += 2) face.box({ builder, min: [u0 + edge, rows[i] + (i ? 0 : 0.01), d], max: [u1 - edge, rows[i + 1], front], colour })
  for (let i = 1; i < rows.length - 1; i += 2) face.box({ builder, min: [u0 + edge + 0.06, rows[i] + 0.06, d], max: [u1 - edge - 0.06, rows[i + 1] - 0.06, d + 0.025], colour })
}

/** Stone steps from the pavement up to the door */
function addSteps({ job, u0, u1, floor, depth }: { job: TownJob; u0: number; u1: number; floor: number; depth: number }) {
  const { face, layers: { plinth } } = job
  const ground = groundAt(job, (u0 + u1) / 2)
  const count = Math.max(Math.round((floor - ground) / stepRise), 1)
  const rise = Math.max(floor - ground, 0.03) / count
  // the threshold lies in the opening
  face.box({ builder: plinth, min: [u0 + 0.2, ground - 0.3, -depth], max: [u1 - 0.2, floor, 0.02], colour: stepColour })
  for (let i = 0; i < count; i++) face.box({ builder: plinth, min: [u0 - i * 0.08, ground - 0.3, 0], max: [u1 + i * 0.08, floor - i * rise, 0.34 + i * 0.29], colour: stepColour })
}

function addCanopy({ job: { face, layers: { metal, plaster }, colours: { trim }, traces }, u0, u1, y }: { job: TownJob; u0: number; u1: number; y: number }) {
  face.box({ builder: plaster, min: [u0, y, 0], max: [u1, y + 0.09, 0.85], colour: trim })
  face.box({ builder: metal, min: [u0 - 0.02, y + 0.09, 0], max: [u1 + 0.02, y + 0.11, 0.88], colour: zinc })
  for (const u of [u0 + 0.12, u1 - 0.12]) metal.tube({ path: [face.point(u, y, 0.7), face.point(u, y - 0.45, 0.02)], radii: [0.02, 0.02], sides: 5, colour: zinc })
  traces.addShelter([[u0, 0], [u1, 0], [u1, 0.85], [u0, 0.85]].map(([u, d]) => face.point(u, y, d)))
}
