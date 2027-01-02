import { findButtress } from '../trees/find-buttress'
import type { Trunk } from './trunk'

/** How far the ridges of its roots swell a trunk towards a side, at some metres above the ground; 1 is none */
export function findRootSwell({ trunk: { roots }, toX, toZ, height }: { trunk: Trunk; toX: number; toZ: number; height: number }) {
  return roots ? findButtress({ angle: Math.atan2(toX, toZ) - roots.turn, height: height / roots.tall, radius: roots.radius }).swell : 1
}
