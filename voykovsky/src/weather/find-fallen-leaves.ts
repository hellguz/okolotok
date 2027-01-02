import { followYear } from '../environment/follow-year'

/** Leaves on the ground through the year, as [day, share]: none in early summer, a few dry ones from the end of July, most in the middle of October, swept and rotting from November, the brown rest in spring; March to May read off photos of 2020 and 2021, the rest is a guess */
const amount: [number, number][] = [[67, 0.65], [105, 0.6], [120, 0.2], [140, 0.02], [150, 0], [205, 0], [215, 0.008], [238, 0.015], [250, 0.08], [270, 0.35], [288, 1], [305, 0.95], [320, 0.8], [349, 0.7]]
/** How far they have rotted; the few of summer are dry and brown */
const decay: [number, number][] = [[130, 1], [225, 0.8], [250, 0.08], [288, 0.08], [305, 0.35], [320, 0.6], [349, 0.85], [365, 0.95]]

/** litter and litterDecay for a day of the year */
export function findFallenLeaves(day: number) {
  return { litter: followYear({ marks: amount, day }), litterDecay: followYear({ marks: decay, day }) }
}
