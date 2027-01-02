import { Vector3 } from 'three/webgpu'
import type { LampKind } from '../area'
import { lanternShape } from './lantern-shape'
import { moscowLampShape } from './moscow-lamp-shape'

/** Ends of the arms of each kind of street lamp, metres from its foot with the road at +z */
export const lampArms: Record<'triple' | 'double' | 'twin' | 'single', [number, number, number][]> = {
  triple: [[-0.3, 12.75, 2.75], [0.3, 11.85, 2.3], [0, 12.2, -2.4]],
  double: [[-0.5, 11.2, 2.1], [0.5, 11.2, 2.1]],
  twin: [[0, 10.9, 2.1], [0, 10.9, -2.1]],
  single: [[0, 9.3, 1.9]],
}

/** Spots just below the lit glass of every head of a lamp, from its foot */
export function findLampHeads(kind: LampKind) {
  if (kind === 'bell') return [new Vector3(0, 3.66, 0.66)]
  if (kind === 'bent') return [new Vector3(0, 4.46, 0.79)]
  if (kind === 'slim') return [new Vector3(0, 4.48, 0.27)]
  if (kind === 'historic') return [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([u, w]) => new Vector3(u * lanternShape.reach, lanternShape.low - 0.02, w * lanternShape.reach))
  if (kind === 'historic-wall') return [new Vector3(0, lanternShape.wallLow - 0.02, lanternShape.wallReach)]
  if (kind === 'iron-bells') return [-1, 1].map((side) => new Vector3(side * moscowLampShape.bell.reach, moscowLampShape.bell.low - 0.02, 0))
  if (kind === 'iron-pair') return [-1, 1].map((side) => new Vector3(side * moscowLampShape.pair.reach, moscowLampShape.pair.low - 0.02, 0))
  // the glass starts at the end of the arm and points on in its direction
  return lampArms[kind].map(([x, y, z]) => new Vector3(x * 0.4, 0, z).setLength(0.285).add(new Vector3(x, y - 0.1, z)))
}
