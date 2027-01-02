import type { RunTimes } from './run-times'
import { cellLength } from './track-cells'

/** One cell of a way: the leg and the second of it in which the nose of a tram reaches it, and those in which its tail leaves it */
export interface Passage { cell: number; enterLeg: number; enter: number; leaveLeg: number; leave: number }

/** When a tram is on which cell of its way */
export function listPassages({ times, way }: { times: RunTimes; way: number[] }): Passage[] {
  const { legs } = times
  // the first place of the middle is half a tram behind the start of the way
  const [half, end] = [legs[0].from, legs[legs.length - 1].to]
  return way.map((cell, i) => {
    const [reached, left] = [Math.max(i * cellLength - half, half), Math.min((i + 1) * cellLength + half, end)]
    const [enterLeg, leaveLeg] = [reached, left].map((metres) => legs.findIndex(({ to }) => metres <= to + 0.01))
    return { cell, enterLeg, enter: times.timeAt({ leg: enterLeg, metres: reached }), leaveLeg, leave: times.timeAt({ leg: leaveLeg, metres: left }) }
  })
}
