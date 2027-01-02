import type { Trunk } from './trunk'

/** Middle and radius of a trunk at some metres above the ground */
export function findTrunkFoot({ trunk: { x, z, foot, radius, narrows, leanX, leanZ }, height }: { trunk: Trunk; height: number }) {
  return { x: x + leanX * height, z: z + leanZ * height, radius: radius + (foot - radius) * Math.exp(-height / narrows) }
}
