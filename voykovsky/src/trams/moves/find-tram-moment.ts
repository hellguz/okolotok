import type { TramRun } from './plan-day'
import type { RunTimes } from './run-times'

/** What a tram does at a moment: metres of its middle, metres per second, the stop where it stands or -1, seconds since it stopped there and until it leaves, and seconds until it reaches the next stop */
export interface TramMoment { metres: number; speed: number; stop: number; since: number; until: number; next: number; arrivesIn: number }

/** False when the tram is not in the area then. next is the number of the coming stop, or -1 after the last */
export function findTramMoment({ run: { leaves, arrives }, times, seconds, out }: { run: TramRun; times: RunTimes; seconds: number; out: TramMoment }) {
  const last = leaves.length - 1
  if (seconds < leaves[0] || seconds >= arrives[last]) return false
  let leg = last
  while (seconds < leaves[leg]) leg--
  const isStanding = seconds >= arrives[leg]
  const moved = seconds - leaves[leg]
  out.metres = isStanding ? times.legs[leg].to : times.placeAt({ leg, seconds: moved })
  out.speed = isStanding ? 0 : times.speedAt({ leg, seconds: moved })
  out.stop = isStanding ? leg : -1
  out.since = isStanding ? seconds - arrives[leg] : 0
  out.until = isStanding ? leaves[leg + 1] - seconds : 0
  out.next = isStanding ? (leg + 1 < last ? leg + 1 : -1) : leg < last ? leg : -1
  out.arrivesIn = out.next < 0 ? Infinity : arrives[out.next] - seconds
  return true
}
