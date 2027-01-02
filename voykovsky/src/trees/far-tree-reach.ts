import { config } from '../config'

/** Pictures and real trees overlap by this share of the distance on both sides */
const overlap = 0.1

/** Distances in metres over which the picture of a tree takes over */
export function farTreeReach() {
  const { from } = config.farTrees
  return { start: from * (1 - overlap), end: from * (1 + overlap) }
}
