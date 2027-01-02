import type { Node } from 'three/webgpu'
import { mix, smoothstep } from 'three/tsl'

export interface RoadTraffic {
  /** Green of the kinds map: asphalt that wheels have polished is lighter than 0.53 */
  wear: Node<'float'>
  /** Share of the ground under snow, 0-1 */
  snow: Node<'float'>
}

/** Share of the leaves that stays in a wheel track */
const left = 0.12

/** How thick leaves lie on the lanes of a street: scattered in patches, fewer the busier it is, and hardly any in the two tracks of each lane, so that a thin line stays between them */
export function findRoadLitter({ uneven, busy, traffic }: { uneven: Node<'float'>; busy: Node<'float'>; traffic: RoadTraffic }) {
  const scattered = uneven.mul(0.26).add(0.03).mul(mix(1, 0.55, busy.sub(1).clamp()))
  return scattered.mul(mix(1, left, findWheelTrack(traffic.wear)))
}

/** 0-1: how much wheels grind the leaves at a place to brown bits; not along kerbs, where nobody drives */
export function findCrushing({ asphalt, busy, byKerb, wear }: { asphalt: Node<'float'>; busy: Node<'float'>; byKerb: Node<'float'>; wear: Node<'float'> }) {
  const driven = mix(0.3, mix(0.6, 1, findWheelTrack(wear)), smoothstep(0.35, 0.8, busy))
  return asphalt.mul(driven).mul(byKerb.mul(0.85).oneMinus())
}

/** The palest asphalt is a road of its own colour, not a track */
function findWheelTrack(wear: Node<'float'>) {
  return smoothstep(0.55, 0.66, wear).mul(smoothstep(0.86, 0.78, wear))
}
