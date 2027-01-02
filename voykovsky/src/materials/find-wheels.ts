import type { Node } from 'three/webgpu'
import { smoothstep } from 'three/tsl'
import { wayMap } from '../weather/way-map'

/** Metres that a track reaches from the middle of a tyre, and up to which it is pressed fully */
const track = { reach: 0.42, full: 0.06 }

/** 1 in the middle of the tracks of cars to 0 beside them; ways are the three layers of the shelter map */
export function findWheels(ways: Node<'vec3'>) {
  const beside = ways.sub(wayMap.edge).abs()
  return smoothstep(track.reach, track.full, beside.x.min(beside.y).min(beside.z))
}
