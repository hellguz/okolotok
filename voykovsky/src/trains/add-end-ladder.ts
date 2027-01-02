import { Vector3 } from 'three/webgpu'
import type { TramParts } from '../trams/tram-parts'

/** Ladder on an upright wall; along is the direction of its rungs */
export function addEndLadder({ parts, at, along, low, high }: { parts: TramParts; at: Vector3; along: Vector3; low: number; high: number }) {
  const count = Math.floor((high - low) / 0.31)
  for (const side of [-0.2, 0.2]) parts.tube({ path: [at.clone().addScaledVector(along, side).setY(low), at.clone().addScaledVector(along, side).setY(high)], radius: 0.014, sides: 5 })
  for (let k = 0; k < count; k++) parts.tube({ path: [-0.2, 0.2].map((side) => at.clone().addScaledVector(along, side).setY(low + 0.12 + k * 0.31)), radius: 0.011, sides: 5 })
}
