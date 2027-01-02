import { Vector3 } from 'three/webgpu'
import type { TramParts } from '../trams/tram-parts'
import { commuterShape, type Bay } from './commuter-shape'

const { floor, ceiling, inner, end, cab } = commuterShape
/** Benches for two on one side of the aisle and for three on the other */
const benches = [{ from: -1.6, to: -0.66 }, { from: 0.2, to: 1.6 }]
const pitch = 0.92

/** Floor, ceiling with light strips, benches, bars to hold on to and glass screens beside the doors */
export function addCommuterInside({ parts, glass, bays, hasCab }: { parts: TramParts; glass: TramParts; bays: Bay[]; hasCab: boolean }) {
  const [rear, front] = [-end + 0.05, hasCab ? cab - 0.05 : end - 0.05]
  parts.use({ paint: 'floorInside' })
  addLevel({ parts, from: rear, to: front, y: floor, way: 1 })
  parts.use({ paint: 'ceiling' })
  addLevel({ parts, from: rear, to: front, y: ceiling, way: -1 })
  parts.use({ paint: 'wallInside' })
  for (const [x, way] of [[rear, 1], [front, -1]]) parts.flat({ corners: [new Vector3(x, floor, -inner), new Vector3(x, floor, inner), new Vector3(x, ceiling, inner), new Vector3(x, ceiling, -inner)], normal: new Vector3(way, 0, 0) })
  parts.use({ paint: 'lightStrip' })
  for (const z of [-0.75, 0.75]) for (let x = rear + 0.3; x + 1.6 < front; x += 1.8) parts.box({ min: [x, ceiling - 0.03, z - 0.07], max: [x + 1.6, ceiling - 0.01, z + 0.07] })
  const doors = bays.filter(({ kind }) => kind === 'door')
  const stops = [rear, ...doors.flatMap(({ from, to }) => [from - 0.25, to + 0.25]), front]
  for (let i = 0; i < stops.length; i += 2) addRoom({ parts, glass, from: stops[i], to: stops[i + 1], isFirst: i === 0, isLast: i === stops.length - 2 })
}

function addLevel({ parts, from, to, y, way }: { parts: TramParts; from: number; to: number; y: number; way: number }) {
  parts.flat({ corners: [new Vector3(from, y, -inner), new Vector3(to, y, -inner), new Vector3(to, y, inner), new Vector3(from, y, inner)], normal: new Vector3(0, way, 0) })
}

/** Benches back to back between two doors */
function addRoom({ parts, glass, from, to, isFirst, isLast }: { parts: TramParts; glass: TramParts; from: number; to: number; isFirst: boolean; isLast: boolean }) {
  if (to - from < 0.8) return
  const count = Math.floor((to - from) / pitch)
  const start = (from + to - count * pitch) / 2
  for (let i = 0; i < count; i++) for (const { from: z0, to: z1 } of benches) addBench({ parts, x: start + (i + 0.5) * pitch, facing: i % 2 ? -1 : 1, z0, z1 })
  for (const [x, isWall] of [[from, isFirst], [to, isLast]] as const) if (!isWall) for (const { from: z0, to: z1 } of benches) addScreen({ parts, glass, x, z0, z1 })
  parts.use({ paint: 'rail' })
  for (const z of [-0.6, 0.14]) parts.tube({ path: [new Vector3(from, 3.18, z), new Vector3(to, 3.18, z)], radius: 0.016, sides: 6 })
}

function addBench({ parts, x, facing, z0, z1 }: { parts: TramParts; x: number; facing: number; z0: number; z1: number }) {
  const back = x - facing * 0.36
  parts.use({ paint: 'trainSeat' })
  parts.box({ min: [x - 0.3, floor + 0.36, z0], max: [x + 0.22, floor + 0.46, z1], bevel: 0.03 })
  parts.box({ min: [back - 0.05, floor + 0.44, z0], max: [back + 0.05, floor + 1.14, z1], bevel: 0.03 })
  parts.use({ paint: 'seatShell' })
  parts.box({ min: [x - 0.2, floor, z0 + 0.12], max: [x + 0.14, floor + 0.36, z0 + 0.18] })
  parts.box({ min: [x - 0.2, floor, z1 - 0.18], max: [x + 0.14, floor + 0.36, z1 - 0.12] })
  parts.use({ paint: 'rail' })
  const aisle = z0 < 0 ? z1 : z0
  parts.box({ min: [back - 0.03, floor + 1.02, aisle - 0.02], max: [back + 0.03, floor + 1.2, aisle + 0.02] })
}

function addScreen({ parts, glass, x, z0, z1 }: { parts: TramParts; glass: TramParts; x: number; z0: number; z1: number }) {
  parts.use({ paint: 'partition' })
  parts.box({ min: [x - 0.02, floor, z0], max: [x + 0.02, floor + 0.75, z1] })
  glass.box({ min: [x - 0.008, floor + 0.75, z0], max: [x + 0.008, floor + 1.75, z1] })
  parts.use({ paint: 'rail' })
  const aisle = z0 < 0 ? z1 : z0
  parts.tube({ path: [new Vector3(x, floor, aisle), new Vector3(x, ceiling, aisle)], radius: 0.018, sides: 8 })
}
