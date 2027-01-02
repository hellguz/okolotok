import type { HallSide } from './railway'

/** Height of the string course of a hall; the frieze and its brackets stand on it */
export const courseHigh = 0.3
const usualPitch = 1.45
/** From the corner of a wall to its first bracket */
const aside = 0.2

/** Places of the brackets along a wall; the panels of the frieze lie between them */
export function spreadBrackets({ length, pitch = usualPitch, side }: { length: number; pitch?: number; side?: HallSide }) {
  const [from, to] = [side?.corners?.[0] === false ? 0 : aside, length - (side?.corners?.[1] === false ? 0 : aside)]
  const count = side?.isPlain ? 1 : Math.max(Math.round((to - from) / pitch), 1)
  return Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count)
}
