import type { Node } from 'three/webgpu'
import { float, max, mix, smoothstep } from 'three/tsl'
import { findRoadLitter, type RoadTraffic } from './find-road-litter'

interface LitterPlace {
  /** From readLitter() */
  under: Node<'float'>
  distance: Node<'float'>
  /** Slow unevenness of 0-1, the red of the snow tile over 31 metres */
  drift: Node<'float'>
  asphalt: Node<'float'>
  paving: Node<'float'>
  byKerb: Node<'float'>
  /** 1 at the edge of a lawn or bed to 0 about 1.5 metres away from it */
  byLawn: Node<'float'>
  /** 0 in yards, about 1 on streets, 2 on the avenue */
  busy: Node<'float'>
  /** Setting of the season, 0-1 */
  litter: Node<'float'>
  /** How far the leaves have rotted, 0-1 */
  decay: Node<'float'>
  /** What wheels and snow ploughs do to it on asphalt; left out for fluff, which every car blows away */
  traffic?: RoadTraffic
}

/** Share of the leaves on asphalt and paving that brooms have taken by the time they are rotten */
const swept = 0.6

/** Metres of the picture that makes the carpet uneven */
export const driftWidth = 31

/** How thick fallen leaves lie, 0 none to 1 a closed carpet: under crowns, in heaps along whatever stops them, few where people walk and wheels run */
export function findLitterDensity({ under, distance, drift, asphalt: covered, paving, byKerb, byLawn, busy, litter, decay, traffic }: LitterPlace) {
  // the mask lets asphalt run on a little under the rim of the paving, where it would count as a gutter
  const asphalt = covered.mul(paving.oneMinus())
  const hard = max(asphalt, paving)
  const road = asphalt.mul(smoothstep(0.35, 0.8, busy))
  const heap = smoothstep(1.1, 0.05, distance.add(drift.sub(0.5).mul(0.8)))
  // wind takes some leaves everywhere
  const open = under.mul(0.93).add(0.07)
  // over bare asphalt they slide on for a long way, so some reach the middle of wide roads
  const supply = traffic ? mix(open, under.mul(0.6).add(0.4), asphalt) : open
  const uneven = smoothstep(0.12, 0.8, drift)
  const quiet = traffic ? mix(uneven.mul(0.2).add(0.04), uneven.mul(0.28).add(0.06), asphalt) : uneven.mul(0.2).add(0.04)
  // no kerb keeps those of a lawn from a footway, so they thin out across it; at a wall the lawn ends in another way
  const spill = paving.mul(byLawn.pow(1.5)).mul(smoothstep(0.6, 1.5, distance))
  const lying = mix(uneven.mul(0.75).add(0.4), mix(quiet, traffic ? findRoadLitter({ uneven, busy, traffic }) : float(0.012), road).mul(decay.mul(-swept).add(1)), hard.mul(spill.oneMinus()))
  const kerbHeap = byKerb.mul(asphalt).mul(uneven.mul(0.5).add(0.25))
  const lies = litter.mul(supply).mul(lying.add(heap.mul(0.55)).add(kerbHeap)).clamp()
  // ploughs take them away with the snow, also where the mask of the asphalt runs out, or they would show in its bare wheel tracks
  return traffic ? lies.mul(smoothstep(0, 0.5, covered).mul(traffic.snow).oneMinus()) : lies
}
