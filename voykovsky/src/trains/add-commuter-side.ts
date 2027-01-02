import { Vector3 } from 'three/webgpu'
import type { PaintName } from '../trams/tram-paints'
import type { TramParts } from '../trams/tram-parts'
import { commuterShape, type Bay } from './commuter-shape'

const { half, inner, flat, window: pane, door, floor, ceiling } = commuterShape
/** Bands of colour from the skirt to the roof */
const bands: { to: number; paint: PaintName }[] = [{ to: 1.2, paint: 'trainTeal' }, { to: 1.72, paint: 'trainWhite' }, { to: 1.78, paint: 'trainYellow' }, { to: 3.03, paint: 'mask' }, { to: flat.high, paint: 'trainWhite' }]
const depth = 0.05

/** One side of a commuter car, from outside and from inside, with its glass */
export function addCommuterSide({ parts, glass, side, bays }: { parts: TramParts; glass: TramParts; side: number; bays: Bay[] }) {
  for (const bay of bays) {
    if (bay.kind === 'wall') addField({ parts, side, bay, low: flat.low, high: flat.high })
    if (bay.kind === 'window') addWindow({ parts, glass, side, bay })
    if (bay.kind === 'door') addDoor({ parts, glass, side, bay })
    addInside({ parts, side, bay })
  }
}

/** Upright rectangle at a distance from the middle; way 1 faces outwards */
function addUpright({ parts, side, z, way = 1, from, to, low, high }: { parts: TramParts; side: number; z: number; way?: number; from: number; to: number; low: number; high: number }) {
  parts.flat({ corners: [new Vector3(from, low, side * z), new Vector3(to, low, side * z), new Vector3(to, high, side * z), new Vector3(from, high, side * z)], normal: new Vector3(0, 0, side * way) })
}

function addField({ parts, side, bay: { from, to }, low, high }: { parts: TramParts; side: number; bay: Bay; low: number; high: number }) {
  let start = flat.low
  for (const { to: end, paint } of bands) {
    const [a, b] = [Math.max(start, low), Math.min(end, high)]
    if (b > a) {
      parts.use({ paint })
      addUpright({ parts, side, z: half, from, to, low: a, high: b })
    }
    start = end
  }
}

/** The four narrow faces between the outside of an opening and what stands in it */
function addReveal({ parts, side, from, to, low, high, deep }: { parts: TramParts; side: number; from: number; to: number; low: number; high: number; deep: number }) {
  const [near, far] = [side * half, side * (half - deep)]
  for (const [x, way] of [[from, 1], [to, -1]]) parts.flat({ corners: [new Vector3(x, low, near), new Vector3(x, low, far), new Vector3(x, high, far), new Vector3(x, high, near)], normal: new Vector3(way, 0, 0) })
  for (const [y, way] of [[low, 1], [high, -1]]) parts.flat({ corners: [new Vector3(from, y, near), new Vector3(to, y, near), new Vector3(to, y, far), new Vector3(from, y, far)], normal: new Vector3(0, way, 0) })
}

function addWindow({ parts, glass, side, bay }: { parts: TramParts; glass: TramParts; side: number; bay: Bay }) {
  const { from, to } = bay
  addField({ parts, side, bay, low: flat.low, high: pane.low })
  addField({ parts, side, bay, low: pane.high, high: flat.high })
  parts.use({ paint: 'seal' })
  addReveal({ parts, side, from, to, low: pane.low, high: pane.high, deep: half - inner })
  // upper quarter opens inwards
  parts.box({ min: [from, 2.6, side * 1.7 - 0.02], max: [to, 2.64, side * 1.7 + 0.02] })
  addUpright({ parts: glass, side, z: half - 0.018, from, to, low: pane.low, high: pane.high })
}

/** Two leaves that slide apart, each with a tall window; they stand back a little */
function addDoor({ parts, glass, side, bay }: { parts: TramParts; glass: TramParts; side: number; bay: Bay }) {
  const { from, to } = bay
  addField({ parts, side, bay, low: flat.low, high: door.low })
  addField({ parts, side, bay, low: door.high, high: flat.high })
  parts.use({ paint: 'seal' })
  addReveal({ parts, side, from, to, low: door.low, high: door.high, deep: depth })
  const middle = (from + to) / 2
  const z = half - depth
  for (const [a, b] of [[from, middle - 0.012], [middle + 0.012, to]]) {
    const [left, right, low, high] = [a + 0.13, b - 0.13, 1.72, 2.92]
    parts.use({ paint: 'trainYellow' })
    addUpright({ parts, side, z, from: a, to: b, low: door.low, high: low })
    addUpright({ parts, side, z, from: a, to: b, low: high, high: door.high })
    addUpright({ parts, side, z, from: a, to: left, low, high })
    addUpright({ parts, side, z, from: right, to: b, low, high })
    addUpright({ parts: glass, side, z: z - 0.01, from: left, to: right, low, high })
    parts.use({ paint: 'doorInside' })
    addUpright({ parts, side, z: z - 0.04, way: -1, from: a, to: b, low: floor, high: low })
    addUpright({ parts, side, z: z - 0.04, way: -1, from: a, to: b, low: high, high: door.high })
    addUpright({ parts, side, z: z - 0.04, way: -1, from: a, to: left, low, high })
    addUpright({ parts, side, z: z - 0.04, way: -1, from: right, to: b, low, high })
  }
  parts.use({ paint: 'gap' })
  addUpright({ parts, side, z: z - 0.004, from: middle - 0.012, to: middle + 0.012, low: door.low, high: door.high })
  parts.use({ paint: 'steel' })
  const step = [side * (half - 0.03), side * (half + 0.07)].sort((a, b) => a - b)
  parts.box({ min: [from, door.low - 0.05, step[0]], max: [to, door.low - 0.01, step[1]] })
  parts.use({ paint: 'greenLine' })
  parts.box({ min: [to + 0.1, 1.98, side * half - 0.012], max: [to + 0.17, 2.05, side * half + 0.012] })
}

/** Lining of the wall that is seen through the windows of the other side */
function addInside({ parts, side, bay: { kind, from, to } }: { parts: TramParts; side: number; bay: Bay }) {
  parts.use({ paint: 'wallInside' })
  const common = { parts, side, z: inner, way: -1, from, to }
  if (kind === 'wall') return addUpright({ ...common, low: floor, high: ceiling })
  if (kind === 'window') addUpright({ ...common, low: floor, high: pane.low })
  addUpright({ ...common, low: kind === 'window' ? pane.high : door.high, high: ceiling })
}
