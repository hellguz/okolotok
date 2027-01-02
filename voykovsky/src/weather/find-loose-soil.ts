import { followYear } from '../environment/follow-year'

/** How easily wet soil comes loose through the year, as [day, share]: roots and grass hold it in summer, after the thaw nothing does; a guess */
const loose: [number, number][] = [[67, 1], [100, 0.9], [125, 0.65], [150, 0.55], [240, 0.55], [285, 0.8], [320, 1], [350, 1]]

export function findLooseSoil(day: number) {
  return followYear({ marks: loose, day })
}
